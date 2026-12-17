import { MsCheck, MsContentCopy } from '@/components/icons';
import React, { useState } from 'react';
import { logger } from '@/lib/logger';

interface CodeActionButtonsProps {
    code: string;
    size?: 'xs' | 'sm' | 'md';
    className?: string;
}

export default function CodeActionButtons({ code, size = 'sm', className = '' }: CodeActionButtonsProps) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        if (!code) return;
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            logger.error('Failed to copy to clipboard:', err);
        }
    };

    const sizeClasses: Record<NonNullable<typeof size>, string> = {
        xs: 'px-2 py-0.5 text-[10px] gap-1',
        sm: 'px-3 py-1.5 text-xs gap-1.5',
        md: 'px-4 py-2 text-sm gap-2',
    };

    const iconSizeClass: Record<NonNullable<typeof size>, string> = {
        xs: 'w-2.5 h-2.5',
        sm: 'w-3 h-3',
        md: 'w-4 h-4',
    };

    const iconClass = iconSizeClass[size];
    const btnClasses = sizeClasses[size];

    return (
        <div className={`inline-flex items-center ${className}`}>
            <button
                onClick={handleCopy}
                disabled={!code}
                className={`inline-flex items-center font-semibold rounded transition-colors
                    ${btnClasses}
                    ${copied
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600'
                    }
                    ${!code ? 'opacity-50 cursor-not-allowed' : ''}`}
                title="Copy code to clipboard"
            >
                {copied ? (
                    <>
                        <MsCheck className={iconClass} />
                        Copied!
                    </>
                ) : (
                    <>
                        <MsContentCopy className={iconClass} />
                        Copy
                    </>
                )}
            </button>
        </div>
    );
}
