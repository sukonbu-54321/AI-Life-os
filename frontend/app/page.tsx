// frontend/app/page.tsx
import HealthInputComponent from '../components/HealthInput';

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50 p-8 font-sans">
      <h1 className="text-3xl font-bold text-center mb-8 text-gray-800">
        AI Life-OS Dashboard
      </h1>
      
      <div className="flex flex-col items-center gap-8">
        
        {/* 上段：Vision（意識の統一） ※今は場所だけ確保 */}
        <div className="w-full max-w-md p-4 border-2 border-dashed border-gray-300 rounded-lg text-center text-gray-500">
          <p>ここにVision（目標）が入ります</p>
        </div>

        {/* 中段：Health & Action（意思決定の自動化） */}
        <HealthInputComponent />

        {/* 下段：App Launcher（既存リソースの活用） ※今は場所だけ確保 */}
        <div className="w-full max-w-md p-4 border-2 border-dashed border-gray-300 rounded-lg text-center text-gray-500">
          <p>ここに既存アプリへのリンクが入ります</p>
        </div>

      </div>
    </div>
  );
}