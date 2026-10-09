import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, XCircle, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration: number;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType, duration?: number) => void;
}

const ToastContext = createContext<ToastContextType>({ showToast: () => {} });

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'info', duration: number = 4000) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts(prev => [...prev, { id, message, type, duration }]);

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  }, []);

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const getIcon = (type: ToastType) => {
    switch (type) {
      case 'success': return <CheckCircle2 size={16} className="text-green-400 shrink-0" />;
      case 'error': return <XCircle size={16} className="text-red-400 shrink-0" />;
      case 'warning': return <AlertCircle size={16} className="text-yellow-400 shrink-0" />;
      case 'info': return <Info size={16} className="text-blue-400 shrink-0" />;
    }
  };

  const getBorderColor = (type: ToastType) => {
    switch (type) {
      case 'success': return 'border-green-600/30';
      case 'error': return 'border-red-600/30';
      case 'warning': return 'border-yellow-600/30';
      case 'info': return 'border-blue-600/30';
    }
  };

  const getBgColor = (type: ToastType) => {
    switch (type) {
      case 'success': return 'bg-green-950/50';
      case 'error': return 'bg-red-950/50';
      case 'warning': return 'bg-yellow-950/50';
      case 'info': return 'bg-blue-950/50';
    }
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Toast Container */}
      <div aria-live="polite" aria-atomic="false" className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`
              pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl
              border backdrop-blur-md shadow-2xl shadow-black/50
              ${getBgColor(toast.type)} ${getBorderColor(toast.type)}
              animate-slide-in
            `}
          >
            {getIcon(toast.type)}
            <p className="text-sm text-white font-medium flex-1">{toast.message}</p>
            <button aria-label="Dismiss notification" onClick={() => removeToast(toast.id)} className="text-gray-500 hover:text-white transition-colors shrink-0">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* Animation styles */}
      <style>{`
        @keyframes slide-in {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }
      `}</style>
    </ToastContext.Provider>
  );
}
