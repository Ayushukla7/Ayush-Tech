import React, { useState, useEffect } from 'react';
import { VolumeX } from 'lucide-react';
import { WireframeGlobe } from './AcidIcons';
import { playTacticalClick, getAudioState, setSoundLevel, subscribeAudioState } from '../utils/audio';

export default function Header({ onOpenResume }) {
  const [audioState, setAudioState] = useState(getAudioState);

  useEffect(() => {
    return subscribeAudioState(setAudioState);
  }, []);

  const navLinks = [
    { label: 'PROJECTS', href: '#projects' },
    { label: 'PROCESS', href: '#process' },
    { label: 'MATRIX', href: '#skills' },
    { label: 'CONTACT', href: '#contact' },
  ];

  const soundOptions = [
    { id: 'off', label: 'OFF' },
    { id: 'low', label: 'LOW' },
    { id: 'high', label: 'HIGH' },
  ];

  return (
    <header className="fixed top-0 inset-x-0 z-40 select-none bg-[#0e0f12]/95 backdrop-blur-md border-b border-[#2a2d39]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-2 font-mono text-[10px] tracking-widest">
        
        {/* LEFT: DIGITAL DESIGNER / VISUAL STRATEGIST */}
        <div className="flex items-center space-x-2 text-[#eae7dd] min-w-0">
          <div className="flex flex-col leading-tight truncate">
            <span className="font-bold uppercase tracking-wider text-[#ccff00] truncate">
              DIGITAL DESIGNER
            </span>
            <span className="text-[#8a8d98] uppercase tracking-wider truncate">
              <span className="hidden sm:inline">VISUAL STRATEGIST // </span>AYUSH SHUKLA
            </span>
          </div>
          <WireframeGlobe className="w-4 h-4 text-[#ccff00] ml-1.5 shrink-0 hidden sm:block" />
        </div>

        {/* CENTER: BASED IN LOCATION */}
        <div className="hidden lg:flex flex-col items-center leading-tight text-[#eae7dd]">
          <span className="text-[#8a8d98] uppercase">BASED IN</span>
          <span className="font-bold flex items-center space-x-1 uppercase text-[#ccff00]">
            <span>GHAZIABAD, INDIA</span>
            <span className="text-white">+</span>
          </span>
        </div>

        {/* RIGHT: NAVIGATION, THEME SOUND (OFF / LOW / HIGH), RESUME & 2026© */}
        <div className="flex items-center space-x-2 sm:space-x-3 text-[#eae7dd] shrink-0">
          {/* Subtle nav links */}
          <nav className="hidden xl:flex items-center space-x-3 text-[#8a8d98] font-bold">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={playTacticalClick}
                className="hover:text-[#ccff00] transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* THEME SOUND CONTROL: OFF | LOW | HIGH */}
          <div
            className="flex items-center border border-[#2a2d39] bg-[#14161c] p-0.5 space-x-0.5"
            role="group"
            aria-label="Theme audio volume"
            title={
              audioState.needsInteraction
                ? 'Theme Song Ready (Dark Synthwave by Alexi Action) — Click LOW / HIGH to play'
                : `Theme Song: ${audioState.level.toUpperCase()} — I Am a Robot (Alexi Action)`
            }
          >
            <span className="hidden sm:inline text-[9px] text-[#8a8d98] font-bold pl-1.5 pr-0.5">
              SND
            </span>
            <div className="flex items-end space-x-0.5 h-3 px-1" aria-hidden="true">
              {audioState.level === 'off' ? (
                <VolumeX className="w-3 h-3 text-[#8a8d98] self-center" />
              ) : (
                <>
                  <span
                    className={`w-0.5 h-2.5 bg-[#ccff00] transition-all ${
                      audioState.isPlaying ? 'eq-bar-1' : 'opacity-60 scale-y-50'
                    }`}
                  />
                  <span
                    className={`w-0.5 bg-[#ccff00] transition-all ${
                      audioState.level === 'high' ? 'h-3' : 'h-2'
                    } ${audioState.isPlaying ? 'eq-bar-2' : 'opacity-60 scale-y-75'}`}
                  />
                  <span
                    className={`w-0.5 h-2 bg-[#ccff00] transition-all ${
                      audioState.isPlaying ? 'eq-bar-3' : 'opacity-60 scale-y-50'
                    }`}
                  />
                </>
              )}
            </div>

            {soundOptions.map((opt) => {
              const isActive = audioState.level === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSoundLevel(opt.id)}
                  aria-pressed={isActive}
                  className={`px-1.5 py-0.5 text-[9px] sm:text-[10px] font-mono font-bold uppercase transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#ccff00] text-black shadow-[1px_1px_0px_#fff]'
                      : 'text-[#8a8d98] hover:text-white hover:bg-[#1e212b]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Quick Resume Button */}
          <button
            onClick={() => { playTacticalClick(); onOpenResume(); }}
            className="px-2 sm:px-2.5 py-1 bg-[#ccff00] hover:bg-white text-black font-anton text-[11px] sm:text-xs uppercase transition-all shadow-[2px_2px_0px_#fff]"
          >
            <span className="sm:hidden">CV ↗</span>
            <span className="hidden sm:inline">RESUME [PDF] ↗</span>
          </button>

          {/* Year & Barcode */}
          <span className="font-bold tracking-widest hidden md:inline">2026©</span>
          <span className="w-8 h-3.5 acid-barcode opacity-80 hidden md:inline-block" />
        </div>

      </div>
    </header>
  );
}
