import React, { useState, useEffect, useRef } from 'react';

// Dữ liệu các màn chơi
const LEVELS = [
  {
    id: 1,
    name: 'Màn 1: Khởi động',
    gridSize: { w: 5, h: 5 },
    start: { x: 0, y: 4, dir: 0 }, // dir: 0=Up, 1=Right, 2=Down, 3=Left
    target: { x: 0, y: 0 },
    obstacles: [],
  },
  {
    id: 2,
    name: 'Màn 2: Rẽ trái rẽ phải',
    gridSize: { w: 5, h: 5 },
    start: { x: 0, y: 4, dir: 0 },
    target: { x: 4, y: 0 },
    obstacles: [
      { x: 0, y: 2 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ],
  },
  {
    id: 3,
    name: 'Màn 3: Zic zac',
    gridSize: { w: 6, h: 6 },
    start: { x: 0, y: 5, dir: 1 },
    target: { x: 5, y: 0 },
    obstacles: [
      { x: 2, y: 5 },
      { x: 2, y: 4 },
      { x: 2, y: 3 },
      { x: 4, y: 0 },
      { x: 4, y: 1 },
      { x: 4, y: 2 },
    ],
  },
  {
    id: 4,
    name: 'Màn 4: Thử thách',
    gridSize: { w: 7, h: 7 },
    start: { x: 3, y: 6, dir: 0 },
    target: { x: 3, y: 0 },
    obstacles: [
      { x: 3, y: 4 },
      { x: 2, y: 4 },
      { x: 4, y: 4 },
      { x: 1, y: 2 },
      { x: 5, y: 2 },
      { x: 3, y: 2 },
    ],
  },
];

// Các hướng di chuyển
const DIRECTIONS = [
  { dx: 0, dy: -1 }, // 0: Up
  { dx: 1, dy: 0 }, // 1: Right
  { dx: 0, dy: 1 }, // 2: Down
  { dx: -1, dy: 0 }, // 3: Left
];

// Hàm phát âm thanh
const playSound = (type) => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    const now = ctx.currentTime;

    if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.1);
      gainNode.gain.setValueAtTime(0.2, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.15); // E5
      osc.frequency.setValueAtTime(783.99, now + 0.3); // G5
      osc.frequency.setValueAtTime(1046.5, now + 0.45); // C6
      gainNode.gain.setValueAtTime(0.2, now);
      gainNode.gain.linearRampToValueAtTime(0, now + 0.6);
      osc.start(now);
      osc.stop(now + 0.6);
    } else if (type === 'crash') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.4);
      gainNode.gain.setValueAtTime(0.2, now);
      gainNode.gain.linearRampToValueAtTime(0, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
    }
  } catch (e) {
    console.error('Audio error', e);
  }
};

export default function App() {
  const [isTailwindLoaded, setIsTailwindLoaded] = useState(false);
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);
  const level = LEVELS[currentLevelIndex];

  const [robotState, setRobotState] = useState({
    ...level.start,
    rotation: level.start.dir * 90,
  });
  const [commands, setCommands] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [gameStatus, setGameStatus] = useState('IDLE'); // IDLE, PLAYING, SUCCESS, CRASH
  const [message, setMessage] = useState('');

  const timerRef = useRef(null);

  // Thêm đoạn mã này để đảm bảo Tailwind CSS tải hoàn tất trước khi hiển thị giao diện
  useEffect(() => {
    if (window.tailwind || document.getElementById('tailwind-cdn')) {
      setIsTailwindLoaded(true);
      return;
    }
    const script = document.createElement('script');
    script.id = 'tailwind-cdn';
    script.src = 'https://cdn.tailwindcss.com';
    script.onload = () => {
      setIsTailwindLoaded(true);
    };
    document.head.appendChild(script);
  }, []);

  // Khởi tạo lại màn chơi khi đổi bài
  useEffect(() => {
    if (isTailwindLoaded) {
      resetLevel();
    }
  }, [currentLevelIndex, isTailwindLoaded]);

  // Xóa timeout khi unmount
  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  const resetLevel = () => {
    clearTimeout(timerRef.current);
    const lvl = LEVELS[currentLevelIndex];
    setRobotState({ ...lvl.start, rotation: lvl.start.dir * 90 });
    setCommands([]);
    setIsPlaying(false);
    setGameStatus('IDLE');
    setMessage('');
  };

  const softReset = () => {
    // Giữ lại lệnh, chỉ reset vị trí robot
    clearTimeout(timerRef.current);
    const lvl = LEVELS[currentLevelIndex];
    setRobotState({ ...lvl.start, rotation: lvl.start.dir * 90 });
    setIsPlaying(false);
    setGameStatus('IDLE');
    setMessage('');
  };

  const addCommand = (cmd) => {
    if (isPlaying || gameStatus === 'SUCCESS' || commands.length >= 20) return;
    playSound('click');
    setCommands([...commands, cmd]);
  };

  const removeLastCommand = () => {
    if (isPlaying || gameStatus === 'SUCCESS') return;
    playSound('click');
    setCommands(commands.slice(0, -1));
  };

  const checkCollision = (x, y) => {
    // Check boundaries
    if (x < 0 || x >= level.gridSize.w || y < 0 || y >= level.gridSize.h) {
      return 'WALL';
    }
    // Check obstacles
    if (level.obstacles.some((obs) => obs.x === x && obs.y === y)) {
      return 'OBSTACLE';
    }
    return null;
  };

  const executeCommands = async () => {
    if (commands.length === 0 || isPlaying) return;

    softReset(); // Đưa robot về vạch xuất phát trước khi chạy
    setIsPlaying(true);
    setGameStatus('PLAYING');
    setMessage('Đang thực thi lệnh...');

    // Lấy state mới nhất từ khởi tạo
    let currentX = level.start.x;
    let currentY = level.start.y;
    let currentDir = level.start.dir;
    let currentRot = currentDir * 90;

    for (let i = 0; i < commands.length; i++) {
      const cmd = commands[i];

      await new Promise((resolve) => {
        timerRef.current = setTimeout(resolve, 600); // Tốc độ di chuyển
      });

      if (cmd === 'FORWARD') {
        currentX += DIRECTIONS[currentDir % 4].dx;
        currentY += DIRECTIONS[currentDir % 4].dy;
      } else if (cmd === 'LEFT') {
        currentDir = (currentDir + 3) % 4;
        currentRot -= 90;
      } else if (cmd === 'RIGHT') {
        currentDir = (currentDir + 1) % 4;
        currentRot += 90;
      }

      setRobotState({
        x: currentX,
        y: currentY,
        dir: currentDir,
        rotation: currentRot,
      });

      const collision = checkCollision(currentX, currentY);
      if (collision) {
        playSound('crash');
        setGameStatus('CRASH');
        setMessage(
          collision === 'WALL'
            ? 'Ôi không! Rô-bốt đụng tường rồi!'
            : 'Ôi không! Rô-bốt đụng chướng ngại vật!'
        );
        setIsPlaying(false);
        return;
      }
    }

    // Sau khi chạy xong tất cả các lệnh
    await new Promise((resolve) => {
      timerRef.current = setTimeout(resolve, 400);
    });

    if (currentX === level.target.x && currentY === level.target.y) {
      playSound('success');
      setGameStatus('SUCCESS');
      setMessage('Tuyệt vời! Rô-bốt đã đến đích!');
    } else {
      playSound('crash');
      setGameStatus('CRASH');
      setMessage('Hết lệnh mà rô-bốt chưa tới đích. Thử lại nhé!');
    }
    setIsPlaying(false);
  };

  // Render Grid
  const renderGrid = () => {
    const cells = [];
    for (let y = 0; y < level.gridSize.h; y++) {
      for (let x = 0; x < level.gridSize.w; x++) {
        let isObstacle = level.obstacles.some(
          (obs) => obs.x === x && obs.y === y
        );
        let isTarget = level.target.x === x && level.target.y === y;
        let isRobot = robotState.x === x && robotState.y === y;

        cells.push(
          <div
            key={`${x}-${y}`}
            className={`w-12 h-12 sm:w-16 sm:h-16 border border-teal-200 flex items-center justify-center text-2xl sm:text-4xl bg-white rounded-md shadow-sm relative`}
          >
            {isObstacle && '🧱'}
            {isTarget && !isRobot && '🏁'}
            {isRobot && (
              <div
                className="absolute transition-all duration-300 ease-in-out z-10 drop-shadow-md"
                style={{ transform: `rotate(${robotState.rotation}deg)` }}
              >
                🤖
              </div>
            )}
            {isTarget && isRobot && (
              <div className="absolute opacity-50 text-xl">🏁</div>
            )}
          </div>
        );
      }
    }
    return (
      <div
        className="grid gap-1 bg-teal-50 p-2 sm:p-4 rounded-xl shadow-inner mx-auto w-max"
        style={{
          gridTemplateColumns: `repeat(${level.gridSize.w}, minmax(0, 1fr))`,
        }}
      >
        {cells}
      </div>
    );
  };

  // Hiển thị màn hình chờ nếu chưa tải xong thư viện giao diện
  if (!isTailwindLoaded) {
    return (
      <div
        style={{
          padding: '50px',
          textAlign: 'center',
          fontFamily: 'sans-serif',
          backgroundColor: '#f0f9ff',
          minHeight: '100vh',
        }}
      >
        <h2 style={{ color: '#0f766e' }}>Đang tải giao diện trò chơi...</h2>
        <p style={{ color: '#64748b' }}>
          Vui lòng đợi giây lát (Đang cài đặt Tailwind CSS)
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-sky-50 font-sans p-4 sm:p-8">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="bg-teal-600 p-4 text-white text-center">
          <h1 className="text-2xl sm:text-3xl font-bold uppercase tracking-wider">
            Khởi động: Điều khiển Rô-bốt
          </h1>
          <p className="text-teal-100 mt-2 text-sm sm:text-base">
            Học sinh đọc lệnh (Tiến, Trái, Phải), Giáo viên nhập để kiểm tra
          </p>
        </div>

        <div className="p-4 sm:p-6 flex flex-col lg:flex-row gap-8">
          {/* Left Column: Grid */}
          <div className="flex-1 flex flex-col items-center">
            <div className="flex justify-between items-center w-full mb-4 px-4">
              <button
                onClick={() =>
                  setCurrentLevelIndex(Math.max(0, currentLevelIndex - 1))
                }
                disabled={currentLevelIndex === 0 || isPlaying}
                className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50 hover:bg-gray-300 font-medium"
              >
                &laquo; Bài trước
              </button>
              <h2 className="text-xl font-bold text-teal-800">{level.name}</h2>
              <button
                onClick={() =>
                  setCurrentLevelIndex(
                    Math.min(LEVELS.length - 1, currentLevelIndex + 1)
                  )
                }
                disabled={currentLevelIndex === LEVELS.length - 1 || isPlaying}
                className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50 hover:bg-gray-300 font-medium"
              >
                Bài tiếp &raquo;
              </button>
            </div>

            {renderGrid()}

            {/* Status Message */}
            <div className="h-12 mt-4 flex items-center justify-center">
              {message && (
                <div
                  className={`px-6 py-2 rounded-full font-bold text-lg animate-bounce
                  ${
                    gameStatus === 'SUCCESS'
                      ? 'bg-green-100 text-green-700 border-2 border-green-500'
                      : gameStatus === 'CRASH'
                      ? 'bg-red-100 text-red-700 border-2 border-red-500'
                      : 'bg-blue-100 text-blue-700'
                  }
                `}
                >
                  {message}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Controls */}
          <div className="w-full lg:w-80 flex flex-col gap-4">
            {/* Command Buttons */}
            <div className="bg-gray-50 p-4 rounded-xl border-2 border-gray-100">
              <h3 className="font-bold text-gray-700 mb-3 text-center border-b pb-2">
                Bảng Điều Khiển
              </h3>
              <div className="grid grid-cols-1 gap-3">
                <button
                  onClick={() => addCommand('FORWARD')}
                  disabled={isPlaying}
                  className="flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 text-white p-3 rounded-lg shadow-sm active:scale-95 transition-transform disabled:opacity-50"
                >
                  <span className="text-2xl">⬆️</span>{' '}
                  <span className="font-bold text-lg">Tiến 1 bước</span>
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => addCommand('LEFT')}
                    disabled={isPlaying}
                    className="flex items-center justify-center gap-2 bg-orange-400 hover:bg-orange-500 text-white p-3 rounded-lg shadow-sm active:scale-95 transition-transform disabled:opacity-50"
                  >
                    <span className="text-2xl">↩️</span>{' '}
                    <span className="font-bold">Quay Trái</span>
                  </button>
                  <button
                    onClick={() => addCommand('RIGHT')}
                    disabled={isPlaying}
                    className="flex items-center justify-center gap-2 bg-orange-400 hover:bg-orange-500 text-white p-3 rounded-lg shadow-sm active:scale-95 transition-transform disabled:opacity-50"
                  >
                    <span className="text-2xl">↪️</span>{' '}
                    <span className="font-bold">Quay Phải</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Command Queue Viewer */}
            <div className="flex-1 bg-yellow-50 p-4 rounded-xl border-2 border-yellow-200 flex flex-col">
              <div className="flex justify-between items-center mb-2">
                <h3 className="font-bold text-yellow-800">
                  Chuỗi lệnh ({commands.length})
                </h3>
                <button
                  onClick={removeLastCommand}
                  disabled={isPlaying || commands.length === 0}
                  className="text-xs bg-red-100 text-red-600 px-2 py-1 rounded hover:bg-red-200 disabled:opacity-50 font-bold"
                >
                  Xóa lệnh cuối
                </button>
              </div>

              <div className="flex-1 bg-white border border-yellow-300 rounded-lg p-2 flex flex-wrap gap-2 content-start min-h-[150px]">
                {commands.map((cmd, idx) => (
                  <div
                    key={idx}
                    className="bg-gray-100 border border-gray-300 rounded px-2 py-1 flex items-center gap-1 shadow-sm"
                  >
                    <span className="text-xs text-gray-500 font-mono">
                      {idx + 1}.
                    </span>
                    <span className="text-xl">
                      {cmd === 'FORWARD' ? '⬆️' : cmd === 'LEFT' ? '↩️' : '↪️'}
                    </span>
                  </div>
                ))}
                {commands.length === 0 && (
                  <div className="text-gray-400 text-sm w-full text-center mt-4 italic">
                    Chưa có lệnh nào.
                    <br />
                    Nhấn nút để thêm lệnh.
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => {
                    playSound('click');
                    resetLevel();
                  }}
                  disabled={isPlaying}
                  className="flex-1 bg-gray-400 hover:bg-gray-500 text-white py-3 rounded-lg font-bold shadow-sm transition-colors disabled:opacity-50"
                >
                  Đặt lại
                </button>
                <button
                  onClick={executeCommands}
                  disabled={isPlaying || commands.length === 0}
                  className="flex-1 bg-green-500 hover:bg-green-600 text-white py-3 rounded-lg font-bold shadow-sm transition-colors text-lg disabled:opacity-50 animate-pulse"
                >
                  ▶ Chạy lệnh
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
