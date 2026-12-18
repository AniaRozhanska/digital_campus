// Вебверсія карти Google: звичайний iframe (WebView у браузері недоступний).
export function GoogleMap({ url }: { url: string; onError?: () => void }) {
  return <iframe title="Карта Google" src={url} style={{ border: 0, width: '100%', height: '100%' }} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />;
}
