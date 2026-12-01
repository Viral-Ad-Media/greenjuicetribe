/* Simple original icons for the admin (20×20 grid). */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const S = (props: P & { children: React.ReactNode }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" {...props} />
);

export const IconLeaf = (p: P) => (
  <S {...p}><path d="M17 2C8 2 3 6.5 3 12.5c0 1.6.5 3 1.3 4.1L2.6 18.3l1.1 1.1 1.7-1.7c1.1.8 2.5 1.3 4.1 1.3C15.5 19 18 12 17 2zm-7.5 15c-1 0-2-.3-2.8-.9l5.6-5.6-1.1-1.1-5.6 5.6c-.6-.8-.9-1.8-.9-2.8C4.7 8 9.5 4.1 15.5 3.6c.4 7.6-1.8 13.4-6 13.4z" /></S>
);
export const IconGauge = (p: P) => (
  <S {...p}><path d="M10 3a8 8 0 0 0-8 8c0 1.7.5 3.2 1.4 4.5l.3.5h12.6l.3-.5A8 8 0 0 0 10 3zm5.4 11H4.6A6 6 0 1 1 15.4 14zM10 6a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm-4 2.6a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm8 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm-1.6-1.9-3 4.4a1.6 1.6 0 1 0 1.4.8l2.4-4.7-.8-.5z" /></S>
);
export const IconPin = (p: P) => (
  <S {...p}><path d="M11.6 2.2 17.8 8.4l-1.4 1.4-1-1-3.6 3.6.5 3.1-1.4 1.4-3-3-4.2 4.2-1.4-.1v-1.4l4.2-4.2-3-3 1.4-1.4 3.1.5L11.6 5l-1-1 1-1.8z" /></S>
);
export const IconMedia = (p: P) => (
  <S {...p}><path d="M3 3h11l3 3v11H3V3zm2 2v10h10V7h-2V5H5zm1 8 2.5-3.5L10 11.5l2-2.5 2 4H6z" /></S>
);
export const IconPage = (p: P) => (
  <S {...p}><path d="M5 2h7l4 4v12H5V2zm2 2v12h7V7h-3V4H7zm1 5h5v1.5H8V9zm0 3h5v1.5H8V12z" /></S>
);
export const IconComment = (p: P) => (
  <S {...p}><path d="M3 4h14v10H9l-4 3v-3H3V4zm2 2v6h2v1.5L9 12h6V6H5z" /></S>
);
export const IconBrush = (p: P) => (
  <S {...p}><path d="M16.8 2.2c.6.6.6 1.5 0 2.1L10.5 10.6 9.4 9.5l6.3-6.3c.3-.3.8-.3 1.1 0zM8.6 10.3l1.1 1.1C9.5 14 7.6 17 3 16.6c1.5-1 1.1-2.6 2-3.9.9-1.3 2.4-2.4 3.6-2.4z" /></S>
);
export const IconUsers = (p: P) => (
  <S {...p}><path d="M7.5 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 1.5C4.5 11 2 12.5 2 15v1.5h11V15c0-2.5-2.5-4-5.5-4zm6-1.7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm.5 1.7c-.5 0-1 .1-1.4.2 1.1.9 1.9 2.1 1.9 3.8v1.5h3.5V15c0-2.3-1.8-4-4-4z" /></S>
);
export const IconSettings = (p: P) => (
  <S {...p}><path d="M3 5h2.3a2.5 2.5 0 0 1 4.4 0H17v1.5H9.7a2.5 2.5 0 0 1-4.4 0H3V5zm4.5 1.8a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM3 13.5h7.3a2.5 2.5 0 0 1 4.4 0H17V15h-2.3a2.5 2.5 0 0 1-4.4 0H3v-1.5zm9.5 1.7a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" /></S>
);
export const IconChart = (p: P) => (
  <S {...p}><path d="M3 3h1.5v12.5H17V17H3V3zm3 9 3-4 3 2.5L16 5l1.2.9-5 6.6-3-2.5L7.2 12.9 6 12z" /></S>
);
export const IconTag = (p: P) => (
  <S {...p}><path d="M3 3h7l7 7-7 7-7-7V3zm1.5 1.5v4.9l5.5 5.5 4.9-4.9-5.5-5.5H4.5zM7 8.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z" /></S>
);
export const IconCart = (p: P) => (
  <S {...p}><path d="M2 3h2.6l.6 2H18l-2.2 7.2a1 1 0 0 1-1 .8H7.4l.4 1.5H16v1.5H6.6L3.5 4.5H2V3zm4.6 3.5 1.4 5h6.2l1.5-5H6.6zM8 17a1.25 1.25 0 1 1 0 2.5A1.25 1.25 0 0 1 8 17zm6 0a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z" /></S>
);
export const IconCollapse = (p: P) => (
  <S {...p}><path d="M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm2.5 4.5L9 10l3.5 3.5-1.1 1.1L6.8 10l4.6-4.6 1.1 1.1z" /></S>
);
export const IconMenu = (p: P) => (
  <S {...p}><path d="M3 5h14v1.8H3V5zm0 4.1h14v1.8H3V9.1zm0 4.1h14V15H3v-1.8z" /></S>
);
export const IconPlus = (p: P) => (
  <S {...p}><path d="M9.2 3h1.6v6.2H17v1.6h-6.2V17H9.2v-6.2H3V9.2h6.2V3z" /></S>
);
export const IconHome = (p: P) => (
  <S {...p}><path d="M10 2.5 2 9.5l1 1.1 1-.9V17h4.5v-4.5h3V17H16V9.7l1 .9 1-1.1-8-7zm4.5 13H13V11H7v4.5H5.5V8.4L10 4.5l4.5 3.9v7.1z" /></S>
);
export const IconCalendar = (p: P) => (
  <S {...p}><path d="M5 2h1.5v2h7V2H15v2h2v13H3V4h2V2zm-.5 6v7.5h11V8h-11zm1.5 1.5h2v2H6v-2z" /></S>
);
export const IconEye = (p: P) => (
  <S {...p}><path d="M10 4.5c-4 0-7 3.5-8 5.5 1 2 4 5.5 8 5.5s7-3.5 8-5.5c-1-2-4-5.5-8-5.5zm0 9.3a3.8 3.8 0 1 1 0-7.6 3.8 3.8 0 0 1 0 7.6zM10 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" /></S>
);
export const IconKey = (p: P) => (
  <S {...p}><path d="M12.5 2a5.5 5.5 0 0 0-5.2 7.3L2 14.6V18h3.4l.6-.6V16h1.4l.6-.6v-1.4H9.4l1.3-1.3A5.5 5.5 0 1 0 12.5 2zm1.3 5.5a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6z" /></S>
);
export const IconArrow = (p: P) => (
  <S {...p}><path d="M5 7.5 10 12.5 15 7.5 16.1 8.6 10 14.7 3.9 8.6z" /></S>
);
export const IconSearch = (p: P) => (
  <S {...p}><path d="M8.5 3a5.5 5.5 0 0 1 4.4 8.8l4.2 4.1-1.1 1.1-4.1-4.2A5.5 5.5 0 1 1 8.5 3zm0 1.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" /></S>
);
export const IconClock = (p: P) => (
  <S {...p}><path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 14a6 6 0 1 1 0-12 6 6 0 0 1 0 12zm.8-10H9.2v4.6l3.6 2.2.8-1.3-2.8-1.7V6z" /></S>
);
export const IconTools = (p: P) => (
  <S {...p}><path d="M16.7 5.3 14 8l-2-2 2.7-2.7A4 4 0 0 0 9.4 8.6L3 15l2 2 6.4-6.4a4 4 0 0 0 5.3-5.3zM5 16.2l-1.2-1.2 6-6 .8.4.4.8-6 6z" /></S>
);
