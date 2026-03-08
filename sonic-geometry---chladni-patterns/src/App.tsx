/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, Music2, Waves, Activity } from 'lucide-react';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isStarted, setIsStarted] = useState(false);
  const [frequency, setFrequency] = useState(0);
  const [amplitude, setAmplitude] = useState(0);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const microphoneRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const animationIdRef = useRef<number | null>(null);

  // Particle state for artistic effect
  const particles = useRef<{ x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }[]>([]);

  useEffect(() => {
    const resizeCanvas = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth * window.devicePixelRatio;
        canvasRef.current.height = window.innerHeight * window.devicePixelRatio;
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
      }
      if (waveformCanvasRef.current) {
        waveformCanvasRef.current.width = 200 * window.devicePixelRatio;
        waveformCanvasRef.current.height = 80 * window.devicePixelRatio;
        const ctx = waveformCanvasRef.current.getContext('2d');
        if (ctx) ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => {
      window.removeEventListener('resize', resizeCanvas);
      stopAudio();
    };
  }, []);

  const startAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
      const audioContext = new AudioContextClass();
      const analyser = audioContext.createAnalyser();
      const microphone = audioContext.createMediaStreamSource(stream);

      analyser.fftSize = 2048;
      microphone.connect(analyser);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
      microphoneRef.current = microphone;

      setIsStarted(true);
      requestAnimationFrame(renderLoop);
    } catch (err) {
      console.error('Microphone access denied:', err);
      alert('Please allow microphone access to experience the art.');
    }
  };

  const stopAudio = () => {
    if (animationIdRef.current) cancelAnimationFrame(animationIdRef.current);
    if (microphoneRef.current) microphoneRef.current.disconnect();
    if (audioContextRef.current) audioContextRef.current.close();
  };

  const renderLoop = () => {
    if (!analyserRef.current || !canvasRef.current) return;

    const analyser = analyserRef.current;
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const timeData = new Uint8Array(analyser.fftSize);
    analyser.getByteFrequencyData(freqData);
    analyser.getByteTimeDomainData(timeData);

    // Calculate stats
    let maxAmp = 0;
    let domFreq = 0;
    let maxVal = 0;
    let sum = 0;
    for (let i = 0; i < freqData.length; i++) {
      sum += freqData[i];
      if (freqData[i] > maxVal) {
        maxVal = freqData[i];
        domFreq = i * (audioContextRef.current?.sampleRate || 44100) / analyser.fftSize;
      }
      maxAmp = Math.max(maxAmp, freqData[i]);
    }
    const avg = sum / freqData.length;
    const normAmp = maxAmp / 255;
    setFrequency(domFreq);
    setAmplitude(normAmp);

    renderArt(freqData, normAmp, domFreq);
    renderWaveform(timeData);

    animationIdRef.current = requestAnimationFrame(renderLoop);
  };

  const renderArt = (freqData: Uint8Array, amp: number, freq: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width / window.devicePixelRatio;
    const h = canvas.height / window.devicePixelRatio;

    // Artistic Trail
    ctx.fillStyle = 'rgba(5, 5, 10, 0.08)';
    ctx.fillRect(0, 0, w, h);

    const centerX = w / 2;
    const centerY = h / 2;
    const time = Date.now() / 1000;

    // Frequency-based color
    const hue = (freq / 1500) * 360 + time * 20;
    const color = `hsla(${hue % 360}, 80%, 60%, ${0.1 + amp * 0.4})`;

    // Draw Ethereal Mandala
    if (amp > 0.05) {
      const layers = 8;
      const symmetry = 12 + Math.floor(amp * 16);
      
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.globalCompositeOperation = 'lighter';

      for (let l = 0; l < layers; l++) {
        const layerRadius = (h * 0.1) + (l * 35) + (amp * 250);
        const layerSpeed = (l % 2 === 0 ? 1 : -1) * (0.15 + l * 0.05);
        
        ctx.beginPath();
        for (let i = 0; i <= symmetry; i++) {
          const angle = (Math.PI * 2 / symmetry) * i + (time * layerSpeed);
          const noise = Math.sin(angle * (3 + l) + time) * (30 * amp * (l + 1));
          const r = layerRadius + noise;
          const x = r * Math.cos(angle);
          const y = r * Math.sin(angle);

          if (i === 0) ctx.moveTo(x, y);
          else {
            const prevAngle = (Math.PI * 2 / symmetry) * (i - 1) + (time * layerSpeed);
            const cpAngle = (angle + prevAngle) / 2;
            const cpR = layerRadius * 1.3 + noise * 2;
            const cpx = cpR * Math.cos(cpAngle);
            const cpy = cpR * Math.sin(cpAngle);
            ctx.quadraticCurveTo(cpx, cpy, x, y);
          }
        }
        
        const layerHue = (hue + l * 25) % 360;
        ctx.strokeStyle = `hsla(${layerHue}, 80%, 60%, ${0.2 + amp * 0.6})`;
        ctx.lineWidth = 0.5 + amp * 4;
        ctx.shadowBlur = 20 * amp;
        ctx.shadowColor = `hsla(${layerHue}, 80%, 60%, 0.5)`;
        ctx.stroke();
      }
      ctx.restore();

      // Add Particles
      if (amp > 0.2) {
        for (let i = 0; i < 3; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 2 + Math.random() * 5;
          particles.current.push({
            x: centerX,
            y: centerY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1.0,
            color: `hsla(${hue % 360}, 90%, 70%, 0.8)`,
            size: 2 + Math.random() * 4
          });
        }
      }
    }

    // Update and Draw Particles
    ctx.save();
    particles.current = particles.current.filter(p => p.life > 0);
    particles.current.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= 0.01;
      
      ctx.beginPath();
      const radius = Math.max(0, p.size * p.life);
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.fill();
    });
    ctx.restore();
  };

  const renderWaveform = (data: Uint8Array) => {
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width / window.devicePixelRatio;
    const h = canvas.height / window.devicePixelRatio;

    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';

    const sliceWidth = w / data.length;
    let x = 0;

    for (let i = 0; i < data.length; i++) {
      const v = data[i] / 128.0;
      const y = v * h / 2;

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);

      x += sliceWidth;
    }

    ctx.lineTo(w, h / 2);
    ctx.stroke();
  };

  return (
    <div className="fixed inset-0 bg-[#05050a] text-white font-sans overflow-hidden select-none">
      {/* Main Art Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Minimalist HUD */}
      <AnimatePresence>
        {isStarted && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 pointer-events-none"
          >
            {/* Top Info */}
            <div className="absolute top-12 left-12 flex flex-col gap-1">
              <h1 className="text-2xl font-light tracking-[0.3em] uppercase opacity-40">Ethereal Flow</h1>
              <div className="flex items-center gap-4 text-[10px] font-mono tracking-widest text-zinc-500 uppercase">
                <span>{Math.round(frequency)} Hz</span>
                <span className="w-1 h-1 bg-zinc-700 rounded-full" />
                <span>{Math.round(amplitude * 100)}% Intensity</span>
              </div>
            </div>

            {/* Bottom Right Waveform */}
            <div className="absolute bottom-12 right-12 flex flex-col items-end gap-3">
              <div className="flex items-center gap-2 text-[10px] font-mono tracking-widest text-zinc-500 uppercase">
                <Activity size={12} className="text-indigo-500" />
                <span>Live Waveform</span>
              </div>
              <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-xl p-4">
                <canvas ref={waveformCanvasRef} className="w-[200px] h-[80px]" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Start Overlay */}
      <AnimatePresence>
        {!isStarted && (
          <motion.div 
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#05050a] cursor-pointer"
            onClick={startAudio}
          >
            <motion.div 
              animate={{ 
                scale: [1, 1.05, 1],
                opacity: [0.3, 0.6, 0.3]
              }}
              transition={{ duration: 4, repeat: Infinity }}
              className="absolute w-[40vw] h-[40vw] bg-indigo-600/10 blur-[100px] rounded-full"
            />
            
            <div className="relative flex flex-col items-center gap-8">
              <div className="w-20 h-20 border border-white/20 rounded-full flex items-center justify-center">
                <Mic className="text-white/40" size={32} />
              </div>
              <div className="text-center">
                <h2 className="text-4xl font-extralight tracking-[0.5em] uppercase mb-4">Sonic Vision</h2>
                <p className="text-xs text-zinc-500 tracking-[0.2em] uppercase">Touch to begin the experience</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Decorative Vignette */}
      <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_200px_rgba(0,0,0,0.8)]" />
    </div>
  );
}
