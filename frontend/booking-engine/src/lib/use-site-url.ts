'use client';
// The website's address for links back to it. Starts as the configured value
// (so server and first client render agree), then switches to the address this
// browser actually reached the booking engine on. See siteUrl().
import { useEffect, useState } from 'react';
import { SITE_URL, siteUrl } from '@/lib/hummingbird';

export function useSiteUrl(): string {
  const [url, setUrl] = useState(SITE_URL);
  useEffect(() => setUrl(siteUrl()), []);
  return url;
}