// src/app/fonts.ts
//
// The same three faces as the main Hummingbird website:
//   Bodoni Moda — display headings
//   Jost        — body text and interface
//   Cinzel      — the "HummingBird" lettering in the logo
import { Bodoni_Moda, Jost, Cinzel } from 'next/font/google';

export const bodoni = Bodoni_Moda({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-bodoni',
  display: 'swap',
});

export const jost = Jost({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-jost',
  display: 'swap',
});

export const cinzel = Cinzel({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-cinzel',
  display: 'swap',
});

/** Class string for <body> — exposes the three CSS variables. */
export const fontVariables = `${bodoni.variable} ${jost.variable} ${cinzel.variable}`;
