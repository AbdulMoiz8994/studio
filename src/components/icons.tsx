import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M12 2a10 10 0 0 0-3.91 19.09" />
      <path d="M12 2a10 10 0 0 1 3.91 19.09" />
      <path d="M2 12a10 10 0 0 1 19.09-3.91" />
      <path d="M2 12a10 10 0 0 0 19.09 3.91" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="M5.91 4.09l1.42 1.42" />
      <path d="M16.67 18.33l1.42 1.42" />
      <path d="M4.09 18.09l1.42-1.42" />
      <path d="M18.33 5.67l1.42-1.42" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}
