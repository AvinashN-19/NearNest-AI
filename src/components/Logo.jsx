export default function Logo({ compact = false, tone = 'light' }) {
  const isLight = tone === 'light'
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative flex h-9.5 w-9.5 items-center justify-center rounded-full border transition ${
          isLight
            ? 'border-[#C69B60]/55 bg-[#10251F]/60 text-[#E9DFC9]'
            : 'border-[#10251F]/15 bg-[#10251F] text-[#E9DFC9]'
        }`}
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M12 2.5C7.86 2.5 4.5 5.86 4.5 10C4.5 15.25 12 21.5 12 21.5C12 21.5 19.5 15.25 19.5 10C19.5 5.86 16.14 2.5 12 2.5Z"
            stroke="#E9DFC9"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14.7 7.3L13.1 11.1L9.3 12.7L10.9 8.9L14.7 7.3Z"
            fill="#C69B60"
            stroke="#10251F"
            strokeWidth="0.5"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="10" r="0.9" fill="#10251F" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-display text-[17px] font-bold tracking-[0.03em] ${
              isLight ? 'text-[#F6F3EB]' : 'text-[#10251F]'
            }`}
          >
            NearNest <span className="text-[#C69B60] italic font-semibold">AI</span>
          </span>
          <span
            className={`mt-0.5 text-[9px] font-medium uppercase tracking-[0.18em] ${
              isLight ? 'text-[#E9DFC9]/75' : 'text-[#5A6760]'
            }`}
          >
            Discover Nearby
          </span>
        </span>
      )}
    </span>
  )
}
