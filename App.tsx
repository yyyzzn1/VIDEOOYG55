
import React, { useState, useEffect, useRef } from 'react';
import { GeminiService } from './services/geminiService';
import { ProcessingState, VideoResult } from './types';

// Components
const Header = () => (
  <header className="py-6 px-4 mb-8 border-b border-white/10 glass-panel sticky top-0 z-50">
    <div className="max-w-6xl mx-auto flex justify-between items-center">
      <div className="flex items-center gap-2">
        <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        </div>
        <h1 className="text-2xl font-extrabold gradient-text tracking-tight">TubeRefine AI</h1>
      </div>
      <p className="text-sm text-slate-400 hidden sm:block">حوّل أفكارك إلى فيديوهات يوتيوب احترافية</p>
    </div>
  </header>
);

const Footer = () => (
  <footer className="py-8 mt-20 border-t border-white/5 text-center text-slate-500 text-sm">
    <p>© 2024 TubeRefine AI - جميع الحقوق محفوظة</p>
  </footer>
);

export default function App() {
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);
  const [instruction, setInstruction] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [processing, setProcessing] = useState<ProcessingState>({ status: 'idle', message: '' });
  const [result, setResult] = useState<VideoResult | null>(null);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  
  // Fixed: Replaced NodeJS.Timeout with browser-compatible ReturnType
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    checkApiKey();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const checkApiKey = async () => {
    try {
      const hasKey = await window.aistudio.hasSelectedApiKey();
      setHasApiKey(hasKey);
    } catch (e) {
      console.error("Error checking API key:", e);
    }
  };

  const handleOpenKeyDialog = async () => {
    await window.aistudio.openSelectKey();
    setHasApiKey(true); 
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setVideoFile(file);
      setVideoPreview(URL.createObjectURL(file));
    }
  };

  const captureFrame = async (): Promise<string | undefined> => {
    if (!videoPreview) return undefined;
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.src = videoPreview;
      video.crossOrigin = "anonymous";
      video.onloadeddata = () => {
        video.currentTime = Math.min(1, video.duration / 2);
      };
      video.onseeked = () => {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      video.onerror = () => resolve(undefined);
    });
  };

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    let secondsLeft = 120; // 2 minutes
    setProcessing(prev => ({ ...prev, timeLeft: secondsLeft }));
    
    timerRef.current = setInterval(() => {
      secondsLeft -= 1;
      if (secondsLeft <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        setProcessing(prev => ({ ...prev, timeLeft: 0, message: 'شارفنا على الانتهاء، نضع اللمسات الأخيرة...' }));
      } else {
        setProcessing(prev => ({ ...prev, timeLeft: secondsLeft }));
      }
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleProcess = async () => {
    if (!instruction) return;
    
    setProcessing({ status: 'analyzing', message: 'جاري تحليل لقطات الفيديو وفهم طلبك...' });
    setResult(null);

    try {
      const frame = await captureFrame();
      
      setProcessing({ 
        status: 'generating', 
        message: 'جاري إنتاج النسخة المحسنة... ستحصل على فيديو مبهر خلال دقيقتين',
        timeLeft: 120
      });
      startTimer();
      
      const refinedUrl = await GeminiService.analyzeAndRefineVideo(instruction, frame, aspectRatio);
      
      stopTimer();
      setResult({ url: refinedUrl, prompt: instruction });
      setProcessing({ status: 'completed', message: 'تم التعديل بنجاح! استمتع بالفيديو الجديد.' });
    } catch (error: any) {
      console.error("Processing Error:", error);
      stopTimer();
      const isNotFound = error.message?.includes("Requested entity was not found");
      if (isNotFound) {
        setHasApiKey(false);
      }
      setProcessing({ 
        status: 'error', 
        message: error.message || 'حدث خطأ أثناء المعالجة، يرجى المحاولة لاحقاً أو التحقق من جودة الفيديو المرفوع.' 
      });
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!hasApiKey) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-950 text-white">
        <div className="max-w-md w-full glass-panel p-8 rounded-2xl text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 bg-indigo-500 rounded-2xl flex items-center justify-center mx-auto mb-4 animate-bounce">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
            </svg>
          </div>
          <h2 className="text-3xl font-bold">مرحباً بك في TubeRefine</h2>
          <p className="text-slate-400">
            لاستخدام تقنيات Veo المتقدمة في معالجة الفيديو، يجب عليك تحديد مفتاح API من مشروع GCP مدفوع.
          </p>
          <a 
            href="https://ai.google.dev/gemini-api/docs/billing" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-xs text-indigo-400 underline block hover:text-indigo-300 transition-colors"
          >
            تعرف على متطلبات الدفع ومفاتيح API
          </a>
          <button
            onClick={handleOpenKeyDialog}
            className="w-full py-4 px-6 bg-indigo-600 hover:bg-indigo-700 rounded-xl font-bold transition-all shadow-xl shadow-indigo-500/20 active:scale-95"
          >
            تفعيل مفتاح API والبدء
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <Header />
      
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          
          <div className="space-y-8">
            <section className="glass-panel p-6 rounded-2xl space-y-6 shadow-lg">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <span className="w-2 h-8 bg-indigo-500 rounded-full"></span>
                خطوة 1: ارفع فيديو أو لقطة
              </h2>
              
              <div 
                className={`relative border-2 border-dashed rounded-xl p-8 transition-colors text-center ${videoPreview ? 'border-indigo-500/50 bg-indigo-500/5' : 'border-slate-700 hover:border-indigo-500/50 hover:bg-white/5'}`}
              >
                <input
                  type="file"
                  accept="video/*,image/*"
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                {!videoPreview ? (
                  <div className="space-y-4">
                    <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center mx-auto">
                      <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                      </svg>
                    </div>
                    <p className="text-slate-400">اسحب الفيديو هنا أو اضغط للاختيار</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <video 
                      src={videoPreview} 
                      className="max-h-64 mx-auto rounded-lg shadow-2xl border border-white/10" 
                      controls 
                    />
                    <button 
                      onClick={(e) => { e.stopPropagation(); setVideoFile(null); setVideoPreview(null); }}
                      className="text-xs text-red-400 hover:text-red-300 px-4 py-2 bg-red-500/10 rounded-full border border-red-500/20"
                    >
                      إزالة الفيديو
                    </button>
                  </div>
                )}
              </div>
            </section>

            <section className="glass-panel p-6 rounded-2xl space-y-6 shadow-lg">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <span className="w-2 h-8 bg-purple-500 rounded-full"></span>
                خطوة 2: ماذا تريد أن نفعل؟
              </h2>
              
              <div className="space-y-4">
                <label className="text-sm text-slate-400 block">اكتب طلبك (سننفذه بدقة ونضيف لمساتنا السحرية):</label>
                <textarea
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  placeholder="مثال: اجعل الألوان سينمائية، أضف إضاءة نيون خلفية، اجعل الحركة أسلس..."
                  className="w-full h-32 bg-slate-900 border border-slate-700 rounded-xl p-4 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all resize-none text-right"
                />
                
                <div className="flex gap-4">
                  <button 
                    onClick={() => setAspectRatio('16:9')}
                    className={`flex-1 py-2 rounded-lg border transition-all font-medium ${aspectRatio === '16:9' ? 'bg-indigo-500/20 border-indigo-500 text-indigo-400' : 'border-slate-700 text-slate-500'}`}
                  >
                    عرض (16:9)
                  </button>
                  <button 
                    onClick={() => setAspectRatio('9:16')}
                    className={`flex-1 py-2 rounded-lg border transition-all font-medium ${aspectRatio === '9:16' ? 'bg-indigo-500/20 border-indigo-500 text-indigo-400' : 'border-slate-700 text-slate-500'}`}
                  >
                    طولي (9:16)
                  </button>
                </div>
              </div>

              <button
                disabled={!instruction || processing.status === 'generating'}
                onClick={handleProcess}
                className={`w-full py-4 rounded-xl font-bold text-lg shadow-xl transition-all flex items-center justify-center gap-3 ${
                  !instruction || processing.status === 'generating' 
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed' 
                  : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-indigo-500/20 active:scale-95'
                }`}
              >
                {processing.status === 'generating' ? 'جاري السحر...' : 'نفذ الطلب بحب واحترافية ✨'}
              </button>
            </section>
          </div>

          <div className="space-y-8">
            <section className="glass-panel p-6 rounded-2xl h-full flex flex-col shadow-lg border-2 border-white/5">
              <h2 className="text-xl font-bold flex items-center gap-2 mb-6">
                <span className="w-2 h-8 bg-emerald-500 rounded-full"></span>
                النتيجة النهائية
              </h2>

              <div className="flex-1 border-2 border-slate-800 rounded-xl bg-slate-900/50 flex flex-col items-center justify-center p-4 relative overflow-hidden min-h-[400px]">
                {processing.status === 'idle' && !result && (
                  <div className="text-center space-y-4 opacity-40">
                    <svg className="w-20 h-20 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p>النتيجة ستظهر هنا بمجرد اكتمال المعالجة</p>
                  </div>
                )}

                {processing.status !== 'idle' && processing.status !== 'completed' && processing.status !== 'error' && (
                  <div className="text-center space-y-8 w-full max-w-xs px-4">
                    <div className="relative">
                      <div className="w-32 h-32 border-4 border-indigo-500/10 border-t-indigo-500 rounded-full animate-spin mx-auto flex items-center justify-center">
                      </div>
                      <div className="absolute inset-0 flex flex-col items-center justify-center space-y-1">
                        {processing.timeLeft !== undefined && (
                          <span className="text-2xl font-black text-white">{formatTime(processing.timeLeft)}</span>
                        )}
                        <span className="text-[10px] uppercase tracking-widest text-indigo-400 font-bold">باقي من الوقت</span>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <p className="text-indigo-400 font-bold animate-pulse text-lg">{processing.message}</p>
                      <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                         <div 
                          className="bg-indigo-500 h-full transition-all duration-1000 ease-linear"
                          style={{ width: `${Math.max(0, Math.min(100, (120 - (processing.timeLeft || 0)) / 1.2))}%` }}
                         ></div>
                      </div>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        نستخدم أقوى محركات الذكاء الاصطناعي العالمية لضمان جودة استثنائية لمحتواك. شكراً لصبرك.
                      </p>
                    </div>
                  </div>
                )}

                {processing.status === 'error' && (
                  <div className="text-center space-y-6 px-8 py-10">
                    <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
                      <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-bold text-white">عذراً، واجهنا مشكلة</h3>
                      <p className="text-red-400 text-sm leading-relaxed">{processing.message}</p>
                    </div>
                    <button 
                      onClick={() => setProcessing({status: 'idle', message: ''})} 
                      className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors text-sm font-medium"
                    >
                      إعادة المحاولة
                    </button>
                  </div>
                )}

                {result && (
                  <div className="w-full h-full flex flex-col items-center justify-between gap-6 p-2">
                    <div className="w-full flex-1 flex items-center justify-center">
                      <video 
                        src={result.url} 
                        className={`rounded-lg shadow-2xl max-h-[450px] w-auto border border-white/10 ${aspectRatio === '9:16' ? 'aspect-[9/16]' : 'aspect-video'}`}
                        controls 
                        autoPlay 
                        loop
                      />
                    </div>
                    <div className="w-full flex gap-4">
                      <a 
                        href={result.url} 
                        download="TubeRefine_Pro_Video.mp4"
                        className="flex-1 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-4l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        تحميل الفيديو بدقة 720p
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
        
        <section className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-panel p-6 rounded-2xl border-t-4 border-t-indigo-500 shadow-md transform hover:-translate-y-1 transition-transform">
            <h3 className="font-bold text-lg mb-2">تعديل دقيق للطلبات</h3>
            <p className="text-slate-400 text-sm">نستخدم أحدث نماذج فهم اللغة العربية لضمان تنفيذ أدق تفاصيل طلبك بجودة عالية.</p>
          </div>
          <div className="glass-panel p-6 rounded-2xl border-t-4 border-t-purple-500 shadow-md transform hover:-translate-y-1 transition-transform">
            <h3 className="font-bold text-lg mb-2">لمسات ذكاء اصطناعي</h3>
            <p className="text-slate-400 text-sm">محركنا الإبداعي يضيف لمسات سينمائية وتأثيرات بصرية تجعل فيديوهاتك أكثر جاذبية للمشاهد.</p>
          </div>
          <div className="glass-panel p-6 rounded-2xl border-t-4 border-t-emerald-500 shadow-md transform hover:-translate-y-1 transition-transform">
            <h3 className="font-bold text-lg mb-2">احترافية كاملة</h3>
            <p className="text-slate-400 text-sm">كل فيديو يتم إنتاجه مصمم ليناسب معايير اليوتيوب من حيث الألوان والوضوح وزوايا العرض.</p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
