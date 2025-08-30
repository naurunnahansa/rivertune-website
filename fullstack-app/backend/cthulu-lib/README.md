# Cthulu-JS Library Examples

This directory contains working examples of the Cthulu-JS library demonstrating various features.

## Running the Examples

```bash
cd cthulu-lib
npm install
npm start
```

## Examples Included

1. **Basic Agent Usage** - Simple question/answer interaction
2. **Conversation with Memory** - Agent remembers context between messages
3. **Structured Output** - Extract structured data using Zod schemas
4. **Tool Usage** - Use custom tools (calculator example)
5. **Streaming Response** - Simulated streaming output with character-by-character display
6. **Multi-Model Usage** - Compare responses from different models

## Fixed Issues

- ✅ **Max Tokens Issue**: Fixed by implementing `getMaxTokensForModel()` function that returns appropriate token limits for each model
- ✅ **Streaming Response**: Implemented character-by-character output simulation for better UX

## Environment Variables

Make sure you have a `.env` file with:
```
OPENAI_API_KEY=your_openai_key
OPENROUTER_API_KEY=your_openrouter_key
```

All examples are now working with actual API calls!