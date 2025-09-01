import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  ChevronLeft, 
  ChevronRight, 
  Mail, 
  Phone, 
  MapPin, 
  Twitter, 
  Linkedin, 
  Github,
  Gamepad2,
  Users,
  Trophy,
  Heart,
  Send,
  Instagram
} from 'lucide-react';
import logoWhite from '../assets/logo_white.png';
import gameboyHero from '../assets/gameboy_hero.png';

export const RivertuneLanding: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [currentGameIndex, setCurrentGameIndex] = useState(0);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });

  const games = [
    {
      title: "Project Keepers",
      description: "A strategic dungeon crawler where you manage a team of heroes defending ancient artifacts from waves of enemies. Build your defenses, upgrade your keepers, and survive the night.",
      gif: "https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.gif",
      color: "from-purple-600 to-pink-600"
    },
    {
      title: "Silver or Lead",
      description: "A noir-inspired action game set in a corrupt city. Make tough choices that affect the story's outcome. Will you take the silver and look away, or face the lead and fight for justice?",
      gif: "https://media.giphy.com/media/l0HlNaQ6gWfllcjDO/giphy.gif",
      color: "from-gray-700 to-gray-900"
    },
    {
      title: "Salarymon",
      description: "Catch and train corporate creatures in this satirical take on monster-collecting games. Battle your way up the corporate ladder while managing your team of Salarymon.",
      gif: "https://media.giphy.com/media/xuXzcHMkuwvf2/giphy.gif",
      color: "from-yellow-500 to-orange-600"
    },
    {
      title: "Yo Kaibit",
      description: "Explore a mystical world where ancient spirits meet modern technology. Collect Kaibits, digital yokai that inhabit our connected world, and uncover the mystery behind the digital realm.",
      gif: "https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/giphy.gif",
      color: "from-blue-600 to-cyan-600"
    }
  ];

  const founder = {
    name: "Haritha Naurunna",
    role: "Founder",
    bio: "Been working in game dev for over 5 years! Loves visual novels and is an awesome dude... I was paid to write this.",
    avatar: "https://i.pravatar.cc/150?img=33"
  };

  const stats = [
    { icon: Gamepad2, value: "4", label: "Games Released" },
    { icon: Users, value: "50K+", label: "Active Players" },
    { icon: Trophy, value: "12", label: "Awards Won" },
    { icon: Heart, value: "100%", label: "Passion" }
  ];

  const nextGame = () => {
    setCurrentGameIndex((prev) => (prev + 1) % games.length);
  };

  const prevGame = () => {
    setCurrentGameIndex((prev) => (prev - 1 + games.length) % games.length);
  };

  const goToGame = (index: number) => {
    setCurrentGameIndex(index);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const response = await fetch('http://localhost:3000/api/contact/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      
      if (data.success) {
        alert(data.message || 'Thanks for reaching out! We\'ll get back to you soon.');
        setFormData({ name: '', email: '', subject: '', message: '' });
      } else {
        alert(data.error || 'Something went wrong. Please try again.');
      }
    } catch (error) {
      console.error('Error submitting form:', error);
      alert('Failed to submit form. Please try again later.');
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      // Use a fixed pixel size for uniform noise
      const pixelSize = 3;
      canvas.width = Math.ceil(window.innerWidth / pixelSize);
      canvas.height = Math.ceil(window.innerHeight / pixelSize);
    };

    const createNoise = () => {
      const w = canvas.width;
      const h = canvas.height;
      const imageData = ctx.createImageData(w, h);
      const buffer = imageData.data;
      
      for (let i = 0; i < buffer.length; i += 4) {
        const grey = Math.random() * 255;
        buffer[i] = grey;
        buffer[i + 1] = grey;
        buffer[i + 2] = grey;
        buffer[i + 3] = 255;
      }
      
      ctx.putImageData(imageData, 0, 0);
    };

    let animationId: number;
    let frameCount = 0;
    const animate = () => {
      frameCount++;
      if (frameCount % 3 === 0) {
        createNoise();
      }
      animationId = requestAnimationFrame(animate);
    };

    resize();
    window.addEventListener('resize', resize);
    animate();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationId);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#282828] via-purple-800 to-purple-900 relative overflow-hidden">
      {/* Subtle gradient overlays for depth */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#282828]/40 to-transparent"></div>
      <div className="absolute inset-0 bg-gradient-to-br from-[#282828]/30 via-transparent to-cyan-600/20"></div>
      
      {/* TV static noise overlay */}
      <canvas 
        ref={canvasRef}
        className="absolute inset-0 opacity-[0.005] pointer-events-none mix-blend-screen"
        style={{ 
          imageRendering: 'pixelated',
          filter: 'contrast(1.2)',
          width: '100%',
          height: '100%',
          objectFit: 'cover'
        }}
      />
      
      {/* Navigation */}
      <nav className="relative z-20 px-8 py-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center">
            <img src={logoWhite} alt="Rivertune Games" className="h-16 w-auto" />
          </div>
          
          <div className="flex items-center gap-10">
            <a href="#home" className="text-white/90 hover:text-white transition font-medium">Home</a>
            <a href="#about" className="text-white/90 hover:text-white transition font-medium">About</a>
            <a href="#team" className="text-white/90 hover:text-white transition font-medium">Team</a>
            <a href="#contact" className="text-white/90 hover:text-white transition font-medium">Contact</a>
            <Link to="/login" className="px-7 py-2.5 bg-white text-purple-900 rounded-full font-semibold hover:bg-gray-100 transition-all hover:scale-105">
              Sign in
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section id="home" className="relative z-10 max-w-7xl mx-auto px-8 pt-16 pb-32">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          {/* Left Content */}
          <div className="space-y-10">
            <div>
              <h1 className="text-5xl md:text-6xl font-black text-white mb-6 leading-tight tracking-tight uppercase" 
                  style={{ fontFamily: "'Rubik Mono One', monospace", letterSpacing: '-0.02em' }}>
                TRYING NOT TO SET THE WORLD ON FIRE...
              </h1>
              <p className="text-xl text-white/80 font-light tracking-wide"
              style={{ fontFamily: "'Rubik Mono One', monospace", letterSpacing: '-0.02em' }}>
                One game at a time
              </p>
            </div>

            {/* Games Carousel */}
            <div className="pt-6">
              <h3 className="text-white text-lg font-bold mb-4" style={{ fontFamily: "'Roboto', sans-serif" }}>Our Games:</h3>
              
              <div className="relative bg-black/20 rounded-xl p-6 backdrop-blur-sm">
                <div className="space-y-4">
                  <h4 className="text-2xl font-bold text-white" style={{ fontFamily: "'Rubik Mono One', monospace" }}>
                    {games[currentGameIndex].title}
                  </h4>
                  
                  <div className="relative h-48 rounded-lg overflow-hidden bg-black/40">
                    <img 
                      src={games[currentGameIndex].gif} 
                      alt={games[currentGameIndex].title}
                      className="w-full h-full object-cover"
                    />
                    <div className={`absolute inset-0 bg-gradient-to-t ${games[currentGameIndex].color} opacity-30 mix-blend-overlay`}></div>
                  </div>
                  
                  <p className="text-white/80 text-sm leading-relaxed" style={{ fontFamily: "'Inter', sans-serif" }}>
                    {games[currentGameIndex].description}
                  </p>
                </div>

                <button 
                  onClick={prevGame}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-all hover:scale-110"
                  aria-label="Previous game"
                >
                  <ChevronLeft className="w-5 h-5 text-white" />
                </button>
                <button 
                  onClick={nextGame}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-all hover:scale-110"
                  aria-label="Next game"
                >
                  <ChevronRight className="w-5 h-5 text-white" />
                </button>

                <div className="flex justify-center gap-2 mt-4">
                  {games.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => goToGame(index)}
                      className={`w-2 h-2 rounded-full transition-all ${
                        index === currentGameIndex 
                          ? 'bg-white w-6' 
                          : 'bg-white/40 hover:bg-white/60'
                      }`}
                      aria-label={`Go to game ${index + 1}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Content - Gameboy Image */}
          <div className="relative flex justify-center lg:justify-end items-center">
            <div className="relative">
              <img 
                src={gameboyHero} 
                alt="Gameboy Console" 
                className="w-full max-w-md lg:max-w-xl transform hover:scale-105 transition-transform duration-500 ease-out animate-subtle-float"
                style={{
                  filter: 'drop-shadow(0 40px 80px rgba(0, 0, 0, 0.4))',
                  transform: 'perspective(1000px) rotateY(-5deg)'
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="relative z-10 py-32 bg-black/20 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-black text-white mb-6" 
                style={{ fontFamily: "'Rubik Mono One', monospace" }}>
              ABOUT RIVERTUNE
            </h2>
            <p className="text-xl text-white/70 max-w-3xl mx-auto">
              We're an independent game studio passionate about creating unique gaming experiences that challenge conventions and spark joy.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-16">
            {stats.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <div key={index} className="text-center">
                  <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-full mb-4">
                    <Icon className="w-8 h-8 text-white" />
                  </div>
                  <div className="text-3xl font-bold text-white mb-2">{stat.value}</div>
                  <div className="text-sm text-white/60">{stat.label}</div>
                </div>
              );
            })}
          </div>

          <div className="bg-white/5 rounded-2xl p-8 md:p-12 backdrop-blur-sm">
            <div className="grid md:grid-cols-2 gap-8">
              <div>
                <h3 className="text-2xl font-bold text-white mb-4" style={{ fontFamily: "'Rubik Mono One', monospace" }}>
                  OUR MISSION
                </h3>
                <p className="text-white/70 leading-relaxed">
                  To craft innovative games that bring people together, spark imagination, and create lasting memories. We believe in the power of play to transform everyday moments into extraordinary adventures.
                </p>
              </div>
              <div>
                <h3 className="text-2xl font-bold text-white mb-4" style={{ fontFamily: "'Rubik Mono One', monospace" }}>
                  OUR APPROACH
                </h3>
                <p className="text-white/70 leading-relaxed">
                  We combine cutting-edge technology with timeless game design principles. Every pixel, every mechanic, and every story beat is carefully crafted to deliver experiences that resonate with players long after they've put down the controller.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section id="team" className="relative z-10 py-32">
        <div className="max-w-7xl mx-auto px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-black text-white mb-6" 
                style={{ fontFamily: "'Rubik Mono One', monospace" }}>
              MEET THE FOUNDER
            </h2>
            <p className="text-xl text-white/70 max-w-3xl mx-auto">
              The creative mind behind Rivertune Games
            </p>
          </div>

          <div className="flex justify-center">
            <div className="group relative max-w-sm">
              <div className="bg-white/5 backdrop-blur-sm rounded-xl p-8 hover:bg-white/10 transition-all duration-300 hover:transform hover:scale-105">
                <div className="w-32 h-32 mx-auto mb-6 rounded-full overflow-hidden ring-4 ring-white/20">
                  <img 
                    src={founder.avatar} 
                    alt={founder.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="text-2xl font-bold text-white text-center mb-2">
                  {founder.name}
                </h3>
                <p className="text-purple-400 text-center text-lg mb-4">
                  {founder.role}
                </p>
                <p className="text-white/70 text-center text-base">
                  {founder.bio}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="relative z-10 py-32 bg-black/20 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-black text-white mb-6" 
                style={{ fontFamily: "'Rubik Mono One', monospace" }}>
              GET IN TOUCH
            </h2>
            <p className="text-xl text-white/70 max-w-3xl mx-auto">
              Have a question, partnership opportunity, or just want to say hi? We'd love to hear from you!
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-12 max-w-6xl mx-auto">
            <div className="space-y-8">
              <div>
                <h3 className="text-2xl font-bold text-white mb-6" style={{ fontFamily: "'Rubik Mono One', monospace" }}>
                  CONTACT INFO
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
                      <Mail className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-white/60 text-sm">Email</p>
                      <p className="text-white">unknownuser12399@gmail.com</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
                      <Phone className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-white/60 text-sm">Phone</p>
                      <p className="text-white">+94759123007</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
                      <MapPin className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-white/60 text-sm">Location</p>
                      <p className="text-white">Colombo, Sri Lanka</p>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-lg font-bold text-white mb-4">Follow Us</h4>
                <div className="flex gap-3">
                  <a href="#" className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition">
                    <Twitter className="w-5 h-5 text-white" />
                  </a>
                  <a href="#" className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition">
                    <Instagram className="w-5 h-5 text-white" />
                  </a>
                  <a href="#" className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition">
                    <Linkedin className="w-5 h-5 text-white" />
                  </a>
                  <a href="#" className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition">
                    <Github className="w-5 h-5 text-white" />
                  </a>
                </div>
              </div>
            </div>

            <div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <input
                    type="text"
                    name="name"
                    placeholder="Your Name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/50 focus:outline-none focus:border-white/40 focus:bg-white/15 transition"
                  />
                </div>
                <div>
                  <input
                    type="email"
                    name="email"
                    placeholder="Your Email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/50 focus:outline-none focus:border-white/40 focus:bg-white/15 transition"
                  />
                </div>
                <div>
                  <input
                    type="text"
                    name="subject"
                    placeholder="Subject"
                    value={formData.subject}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/50 focus:outline-none focus:border-white/40 focus:bg-white/15 transition"
                  />
                </div>
                <div>
                  <textarea
                    name="message"
                    placeholder="Your Message"
                    rows={5}
                    value={formData.message}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/50 focus:outline-none focus:border-white/40 focus:bg-white/15 transition resize-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full px-6 py-3 bg-white text-purple-900 rounded-lg font-bold hover:bg-gray-100 transition-all hover:scale-105 flex items-center justify-center gap-2"
                >
                  Send Message
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 py-8 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img src={logoWhite} alt="Rivertune Games" className="h-10 w-auto" />
              <span className="text-white/60 text-sm">© 2024 Rivertune Games. All rights reserved.</span>
            </div>
            <div className="flex gap-6">
              <a href="#" className="text-white/60 hover:text-white text-sm transition">Privacy Policy</a>
              <a href="#" className="text-white/60 hover:text-white text-sm transition">Terms of Service</a>
              <a href="#" className="text-white/60 hover:text-white text-sm transition">Press Kit</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};