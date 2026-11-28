export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="42" height="42" rx="8" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M14 20.5c0-4.2 2.4-7.5 6-8.4 1-.2 1.6-1.4 1.2-2.3L20 7.2c2.6 1 4.4 3.4 4.4 6.2 0 .4 0 .8-.1 1.2 3.2.6 5.7 3.4 5.7 6.8V28c0 4.2-2.6 7-6.8 7h-6.4c-4.2 0-6.8-2.8-6.8-7v-7.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="22.5" r="1.15" fill="currentColor" />
      <circle cx="27.2" cy="22.5" r="1.15" fill="currentColor" />
      <path d="M21.2 27.2h4.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
