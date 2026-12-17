/**
 * @file Toast.tsx
 * @description Single toast notification card (~80 lines).
 * Key features: auto-dismisses after 5 s with a CSS fade-out animation, manual dismiss button,
 * four style variants (success/error/warning/info).
 * Integration: rendered by `App.tsx` in a fixed overlay stack; receives `ToastMessage`
 * from toast state and calls `onDismiss` when the timer or button fires.
 */
import { MsCheckCircleFilled, MsClose, MsErrorFilled, MsInfoFilled, MsWarningFilled } from '@/components/icons';
import React, { useEffect, useState } from 'react';
import type { ToastMessage } from '@/types';

interface ToastProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsExiting(true);
      setTimeout(() => onDismiss(toast.id), 300); // Wait for animation
    }, 5000);

    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(() => onDismiss(toast.id), 300);
  };

  const typeClasses = {
    success: 'bg-green-100 border-green-500 text-green-700 dark:bg-green-900/50 dark:border-green-700 dark:text-green-300',
    error: 'bg-red-100 border-red-500 text-red-700 dark:bg-red-900/50 dark:border-red-700 dark:text-red-300',
    warning: 'bg-yellow-100 border-yellow-500 text-yellow-700 dark:bg-yellow-900/50 dark:border-yellow-700 dark:text-yellow-300',
    info: 'bg-blue-100 border-blue-500 text-blue-700 dark:bg-blue-900/50 dark:border-blue-700 dark:text-blue-300',
  };

  const Icon: React.FC = () => {
    switch (toast.type) {
      case 'success':
        return <MsCheckCircleFilled className="h-5 w-5" />;
      case 'error':
        return <MsErrorFilled className="h-5 w-5" />;
      case 'warning':
        return <MsWarningFilled className="h-5 w-5" />;
      case 'info':
        return <MsInfoFilled className="h-5 w-5" />;
    }
  };
  
  return (
    <>
      <style>{`
        @keyframes toast-in {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes toast-out {
          from { transform: translateX(0); opacity: 1; }
          to { transform: translateX(100%); opacity: 0; }
        }
        .toast-enter { animation: toast-in 0.3s ease-out forwards; }
        .toast-exit { animation: toast-out 0.3s ease-in forwards; }
      `}</style>
      <div className={`w-80 max-w-sm rounded-lg shadow-lg border-l-4 p-4 flex items-start space-x-3 ${typeClasses[toast.type]} ${isExiting ? 'toast-exit' : 'toast-enter'}`}>
        <div className="flex-shrink-0"><Icon /></div>
        <div className="flex-grow text-sm">{toast.message}</div>
        <button onClick={handleDismiss} aria-label="Dismiss notification" className="flex-shrink-0 -mr-1 -mt-1 p-1 rounded-full hover:bg-black/10">
          <MsClose className="h-4 w-4" />
        </button>
      </div>
    </>
  );
};

export default Toast;
