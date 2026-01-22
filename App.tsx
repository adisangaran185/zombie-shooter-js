
import React, { useState, useCallback, useEffect } from 'react';
import { GameState } from './types';
import GameView from './components/GameView';
import { audioService } from './services/audioService';
import './index.css';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [score, setScore] = useState(0);
  const [survivalTime, setSurvivalTime] = useState(0);

  const startGame = useCallback(() => {
    audioService.init();
    setGameState(GameState.PLAYING);
    setScore(0);
    setSurvivalTime(0);
  }, []);

  const handleGameOver = useCallback((finalScore: number, finalTime: number) => {
    setScore(finalScore);
    setSurvivalTime(finalTime);
    setGameState(GameState.GAMEOVER);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGameState(prev => {
          if (prev === GameState.PLAYING) return GameState.PAUSED;
          if (prev === GameState.PAUSED) return GameState.PLAYING;
          return prev;
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="relative w-screen h-screen bg-black text-white font-sans overflow-hidden">
      {gameState === GameState.START && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-50 p-4">
          <h1 className="text-6xl md:text-8xl font-black text-red-600 mb-4 tracking-tighter drop-shadow-lg italic">NECRO-STRIKE</h1>
          <p className="text-xl text-gray-400 mb-12">Survive as long as you can.</p>
          <button 
            onClick={startGame}
            className="px-10 py-4 bg-red-700 hover:bg-red-600 text-white font-bold rounded-md transition-all transform hover:scale-105 active:scale-95 shadow-xl uppercase tracking-widest border-b-4 border-red-900"
          >
            Start Mission
          </button>
          <div className="mt-12 text-gray-500 grid grid-cols-2 gap-8 text-sm uppercase">
            <div><span className="text-white font-bold">WASD</span> Move</div>
            <div><span className="text-white font-bold">LMB</span> Shoot</div>
            <div><span className="text-white font-bold">R</span> Reload</div>
            <div><span className="text-white font-bold">ESC</span> Pause</div>
          </div>
        </div>
      )}

      {gameState === GameState.PAUSED && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 z-50 backdrop-blur-sm">
          <h2 className="text-5xl font-bold mb-8 italic">MISSION PAUSED</h2>
          <button 
            onClick={() => setGameState(GameState.PLAYING)}
            className="px-10 py-4 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded transition-all shadow-lg uppercase"
          >
            Resume
          </button>
        </div>
      )}

      {gameState === GameState.GAMEOVER && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-950/90 z-50 backdrop-blur-md">
          <h2 className="text-7xl font-black text-red-500 mb-4 italic">KIA</h2>
          <p className="text-2xl mb-2 text-white">Score: <span className="font-bold">{score}</span></p>
          <p className="text-lg text-gray-300 mb-10">Time Survived: <span className="font-mono">{Math.floor(survivalTime / 1000)}s</span></p>
          <button 
            onClick={startGame}
            className="px-10 py-4 bg-white text-black font-black rounded-md hover:bg-gray-200 transition-all uppercase tracking-widest"
          >
            Retry Mission
          </button>
        </div>
      )}

      <GameView 
        isActive={gameState === GameState.PLAYING} 
        onGameOver={handleGameOver}
      />
    </div>
  );
};

export default App;
