// frontend/components/CoreHUD.tsx
'use client';

type CoreHUDProps = {
  mission: string;
  progress: number;
  remainingDays: number;
  notToDoList: string[];
  timeColorClass: string;
  targetDate?: string;
};

// 【可用性(Availability)】情報の階層化（進捗、ミッション、禁止事項）。
// 最も重要な「今やるべきこと」に即座にアクセスできる、行動の羅針盤としてのUI設計。
export default function CoreHUD({ mission, progress, remainingDays, notToDoList, timeColorClass, targetDate }: CoreHUDProps) {
  return (
    <div className={`w-full max-w-2xl p-6 rounded-2xl border-2 shadow-2xl transition-all duration-1000 ${timeColorClass} border-opacity-50`}>
      
      {/* 1. 資本主義逃避行プログレスバー */}
      <div className="mb-8">
        <div className="flex justify-between text-gray-300 text-xs font-bold mb-2 tracking-widest">
          <div className="flex flex-col">
            <span>TARGET: {targetDate ? new Date(targetDate).toLocaleDateString('sv-SE').replace(/-/g, '.') : '2028.04'} FOUNDATION ACTIVE</span>
            <span className="text-blue-400 text-lg">あと {remainingDays} 日</span>
          </div>
          <span className="text-green-400 self-end text-xl">{progress.toFixed(2)}%</span>
        </div>
        <div className="w-full bg-black bg-opacity-40 rounded-full h-4 overflow-hidden border border-gray-700 shadow-inner">
          <div 
            className="bg-gradient-to-r from-green-600 to-green-400 h-full transition-all duration-1000" 
            style={{ width: `${progress}%` }}
          ></div>
        </div>
      </div>

      {/* 2. 本日の最重要タスク (The ONE Thing) = Today's Mission */}
      <div className="mb-6 border border-blue-500 border-opacity-30 bg-black bg-opacity-20 rounded-lg p-5 border-l-4 border-l-blue-500">
        <h3 className="text-blue-400 text-xs font-bold mb-2 flex items-center tracking-widest">
          <span className="mr-2">💎</span> 本日の最重要タスク (The ONE Thing)
        </h3>
        <p className="text-white text-xl font-bold leading-tight">
          {mission}
        </p>
      </div>

      {/* 3. NOT-TO-DO LIST */}
      <div className="border border-red-500 border-opacity-30 bg-black bg-opacity-20 rounded-lg p-5 border-l-4 border-l-red-500">
        <h3 className="text-red-400 text-xs font-bold mb-4 flex items-center tracking-widest">
          <span className="mr-2">🚫</span> NOT-TO-DO LIST
        </h3>
        <ul className="space-y-3">
          {notToDoList.map((item, index) => (
            <li key={index} className="flex items-center text-gray-300 font-medium">
              <span className="text-red-500 mr-3 text-lg">×</span> {item}
            </li>
          ))}
        </ul>
      </div>

    </div>
  );
}