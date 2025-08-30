import { AgentMessage, Role } from './openrouter_agent_types';
import { ToolCall, ToolResult } from './openrouter_tool';

export interface DataStoreCallback {
  (_event: { type: 'set' | 'get', data: Record<string, any> }): void;
}

export class DataStore {
  private store: Record<string, any> = { state: 'start', step: 0, superStep: 0 };
  private placeholderFormat = '<{key}>';
  private callback?: DataStoreCallback;

  constructor(callback?: DataStoreCallback) {
    this.callback = callback;
  }

  set(key: string, value: any): void {
    this.store[key] = value;
    this.callback?.({ type: 'set', data: { ...this.store } });
  }

  get(key: string): any {
    this.callback?.({ type: 'get', data: { ...this.store } });
    return this.store[key];
  }

  addObjKeyValue(input: Record<string, any>): void {
    Object.entries(input).forEach(([k, v]) => this.set(k, v));
  }

  replacePlaceholders(text: string): string {
    return Object.entries(this.store).reduce((tpl, [k, v]) => {
      const pattern = new RegExp(this.placeholderFormat.replace('{key}', k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
      return tpl.replace(pattern, String(v));
    }, text);
  }

  getAll(): Record<string, any> {
    return { ...this.store };
  }

  clear(): void {
    this.store = { state: 'start', step: 0, superStep: 0 };
    this.callback?.({ type: 'set', data: { ...this.store } });
  }

  has(key: string): boolean {
    return key in this.store;
  }

  delete(key: string): boolean {
    if (!(key in this.store)) return false;
    delete this.store[key];
    this.callback?.({ type: 'set', data: { ...this.store } });
    return true;
  }

  size(): number {
    return Object.keys(this.store).length;
  }

  setCallback(callback?: DataStoreCallback): void {
    this.callback = callback;
  }
}

export interface MemoryConfig {
  maxMessages?: number;
  preserveSystem?: boolean;
  autoTruncate?: boolean;
  enableDataStore?: boolean;
}

export class ConversationMemory {
  private messages: AgentMessage[] = [];
  private config: MemoryConfig;
  private dataStore?: DataStore;

  constructor(config: MemoryConfig = {}) {
    this.config = {
      maxMessages: 100,
      preserveSystem: true,
      autoTruncate: true,
      enableDataStore: true,
      ...config,
    };
    if (this.config.enableDataStore) this.dataStore = new DataStore();
  }

  private processContent(content: string): string {
    return this.dataStore ? this.dataStore.replacePlaceholders(content) : content;
  }

  getDataStore() { return this.dataStore; }
  setData(k: string, v: any) { this.dataStore?.set(k, v); }
  getData(k: string) { return this.dataStore?.get(k); }
  addDataObject(obj: Record<string, any>) { this.dataStore?.addObjKeyValue(obj); }

  addSystemMessage(c: string) {
    const content = this.processContent(c);
    this.messages.push({ role: Role.SYSTEM, content });
    this.handleTruncation();
  }

  addHumanMessage(c: string) {
    const content = this.processContent(c);
    this.messages.push({ role: Role.USER, content });
    this.handleTruncation();
  }

  addAssistantMessage(content: string, toolCalls?: ToolCall[]) {
    const msg: AgentMessage = { role: Role.ASSISTANT, content, ...(toolCalls && { tool_calls: toolCalls }) };
    this.messages.push(msg);
    this.handleTruncation();
  }

  addToolResult(result: ToolResult) {
    const msg: AgentMessage = { role: Role.TOOL, content: result.content, tool_call_id: result.tool_call_id };
    this.messages.push(msg);
    this.handleTruncation();
  }

  addToolResults(results: ToolResult[]) { results.forEach(r => this.addToolResult(r)); }

  addMessage(m: AgentMessage) {
    const content = (m.role === 'system' || m.role === 'user') ? this.processContent(m.content) : m.content;
    const msg = { ...m, content };
    this.messages.push(msg);
    this.handleTruncation();
  }

  addMessages(msgs: AgentMessage[]) { msgs.forEach(m => this.addMessage(m)); }

  getMessages(): AgentMessage[] {
    return this.messages.map(m => (m.role === 'system' && this.dataStore) ? { ...m, content: this.processContent(m.content) } : m);
  }

  getAgentMessages(): AgentMessage[] {
    return this.messages.map(m => ({ role: m.role, content: (m.role === 'system' && this.dataStore) ? this.processContent(m.content) : m.content, ...(m.tool_calls && { tool_calls: m.tool_calls }), ...(m.tool_call_id && { tool_call_id: m.tool_call_id }) }));
  }

  getLastMessages(n: number) { return this.messages.slice(-n); }
  getMessagesByRole(role: AgentMessage['role']) { return this.messages.filter(m => m.role === role); }

  getSummary() {
    const s = { totalMessages: this.messages.length, systemMessages: 0, userMessages: 0, assistantMessages: 0, toolMessages: 0, hasToolCalls: false, dataStoreEnabled: !!this.dataStore, dataStoreSize: this.dataStore?.size() || 0 };
    this.messages.forEach(m => {
      if (m.role === Role.SYSTEM) s.systemMessages++;
      if (m.role === Role.USER) s.userMessages++;
      if (m.role === Role.ASSISTANT) { s.assistantMessages++; if (m.tool_calls) s.hasToolCalls = true; }
      if (m.role === Role.TOOL) { s.toolMessages++; s.hasToolCalls = true; }
    });
    return s;
  }

  clear() {
    this.messages = [];
  }

  reset() {
    if (this.config.preserveSystem) this.messages = this.messages.filter(m => m.role === 'system');
    else return this.clear();
  }

  clearDataStore() { this.dataStore?.clear(); }
  getLastUserMessage() { return this.getMessagesByRole(Role.USER).at(-1); }
  getLastAssistantMessage() { return this.getMessagesByRole(Role.ASSISTANT).at(-1); }
  isEmpty() { return this.messages.length === 0; }
  hasOnlySystemMessages() { return this.messages.length > 0 && this.messages.every(m => m.role === Role.SYSTEM); }

  toString(): string {
    const log = this.messages.map(m => {
      let str = `[${m.role.toUpperCase()}]: ${m.content}`;
      if (m.tool_calls) str += `\n  Tool calls: ${m.tool_calls.map(t => t.function.name).join(', ')}`;
      if (m.tool_call_id) str += `\n  (Tool call ID: ${m.tool_call_id})`;
      return str;
    }).join('\n\n');
    return this.dataStore ? `${log}\n\n[DATASTORE]: ${JSON.stringify(this.dataStore.getAll(), null, 2)}` : log;
  }

  toJSON() {
    return {
      messages: this.getMessages(),
      config: this.config,
      summary: this.getSummary(),
      ...(this.dataStore && { dataStore: this.dataStore.getAll() }),
    };
  }

  static fromJSON(data: { messages: AgentMessage[], config?: MemoryConfig, dataStore?: Record<string, any> }) {
    const memory = new ConversationMemory(data.config);
    memory.addMessages(data.messages);
    if (data.dataStore && memory.dataStore) memory.dataStore.addObjKeyValue(data.dataStore);
    return memory;
  }

  private handleTruncation(): void {
    if (!this.config.autoTruncate || !this.config.maxMessages) return;
    if (this.messages.length > this.config.maxMessages) {
      const sys = this.messages.filter(m => m.role === 'system' && this.config.preserveSystem);
      const rest = this.messages.filter(m => !(m.role === 'system' && this.config.preserveSystem)).slice(-(this.config.maxMessages - sys.length));
      const newMsgs = [...sys, ...rest];
      if (newMsgs.length !== this.messages.length) {
        this.messages = newMsgs;
      }
    }
  }

  updateConfig(newCfg: Partial<MemoryConfig>): void {
    const prev = this.config.enableDataStore;
    this.config = { ...this.config, ...newCfg };
    if (newCfg.enableDataStore !== undefined && newCfg.enableDataStore !== prev) {
      this.dataStore = newCfg.enableDataStore ? new DataStore() : undefined;
    }
    this.handleTruncation();
  }

  getConfig(): MemoryConfig { return { ...this.config }; }

  incrementData(key: string, amt = 1): void { if (this.dataStore) this.dataStore.set(key, (this.dataStore.get(key) || 0) + amt); }
  setDataBatch(data: Record<string, any>): void { this.dataStore?.addObjKeyValue(data); }
  getDataBatch(keys: string[]): Record<string, any> {
    return keys.reduce((obj, k) => ({ ...obj, [k]: this.dataStore?.get(k) }), {});
  }
  hasData(k: string) { return this.dataStore?.has(k) || false; }
  deleteData(k: string) { return this.dataStore?.delete(k) || false; }
  getAllData() { return this.dataStore?.getAll() || {}; }
  replacePlaceholders(text: string): string { return this.processContent(text); }
  addSystemMessageWithData(content: string, data?: Record<string, any>) {
    if (data) this.dataStore?.addObjKeyValue(data);
    this.addSystemMessage(content);
  }
  updateState(state: string, step?: number): void {
    if (!this.dataStore) return;
    this.dataStore.set('state', state);
    if (step !== undefined) this.dataStore.set('step', step);
  }
  getCurrentState(): { state: string, step: number, superStep: number } {
    return {
      state: this.dataStore?.get('state') || 'start',
      step: this.dataStore?.get('step') || 0,
      superStep: this.dataStore?.get('superStep') || 0,
    };
  }
}