// Карта Google у WebView (iOS/Android). Вебверсія — у map-view.web.tsx.
// Карту вкладаємо в маленьку HTML-сторінку з iframe: так Android WebView рендерить її
// в мобільному розмірі на весь блок, а не як обрізану десктопну сторінку.
import { useMemo } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { C } from './theme';

const page = (url: string) => `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>html,body{margin:0;padding:0;height:100%;width:100%;background:${C.panelDeep};overflow:hidden}
iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style></head>
<body><iframe src="${url.replace(/"/g, '&quot;')}" allowfullscreen referrerpolicy="no-referrer-when-downgrade"></iframe></body></html>`;

export function GoogleMap({ url, onError }: { url: string; onError?: () => void }) {
  const source = useMemo(() => ({ html: page(url), baseUrl: 'https://www.google.com' }), [url]);
  return (
    <WebView
      key={url}
      source={source}
      originWhitelist={['*']}
      javaScriptEnabled
      domStorageEnabled
      thirdPartyCookiesEnabled
      startInLoadingState
      nestedScrollEnabled
      setSupportMultipleWindows={false}
      renderLoading={() => (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: C.panelDeep }}>
          <ActivityIndicator color={C.yellow} />
        </View>
      )}
      // Сама карта живе в iframe. Якщо користувач натисне «Відкрити в Google Картах»,
      // сторінка спробує відкритися на весь екран — тоді відкриваємо застосунок/браузер.
      onShouldStartLoadWithRequest={req => {
        if (req.isTopFrame === false) return true;
        if (req.url.startsWith('about:') || req.url.startsWith('data:') || req.url === 'https://www.google.com/') return true;
        void Linking.openURL(req.url).catch(() => {});
        return false;
      }}
      style={{ backgroundColor: C.panelDeep }}
      onError={onError}
    />
  );
}
