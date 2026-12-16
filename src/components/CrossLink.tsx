import React from 'react';
import { ArrowUpRight } from 'lucide-react';

interface CrossLinkProps {
  label: string;
  onClick: () => void;
  tone?: 'amber' | 'rust' | 'indigo' | 'emerald' | 'ink';
  prefix?: string;
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<CrossLinkProps['tone']>, string> = {
  amber: 'text-[#854D0E] border-[#854D0E]/45 hover:text-[#5C3409] hover:border-[#5C3409]',
  rust: 'text-[#9A3412] border-[#9A3412]/45 hover:text-[#7C2D12] hover:border-[#7C2D12]',
  indigo: 'text-[#1E40AF] border-[#1E40AF]/45 hover:text-[#1E3A8A] hover:border-[#1E3A8A]',
  emerald: 'text-[#0F766E] border-[#0F766E]/45 hover:text-[#115E59] hover:border-[#115E59]',
  ink: 'text-[#1B1610] border-[#1B1610]/40 hover:text-[#854D0E] hover:border-[#854D0E]',
};

export const CrossLink: React.FC<CrossLinkProps> = ({
  label,
  onClick,
  tone = 'amber',
  prefix,
  className = '',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-0.5 text-left font-medium border-b border-dashed transition-colors cursor-pointer align-baseline py-0.5 ${TONE_CLASSES[tone]} ${className}`}
    >
      {prefix && <span className="text-[#6B5A42] font-normal mr-1">{prefix}</span>}
      <span>{label}</span>
      <ArrowUpRight className="w-3 h-3 shrink-0 opacity-75" />
    </button>
  );
};
