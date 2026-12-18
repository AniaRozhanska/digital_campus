// Декор екранів входу: дві балки, драбина, якою лізе маскот, монети й серце, що б'ється.
import { View } from 'react-native';
import { Blink, Climber, CoinRun, Pulse } from './intro';
import { PixelIcon } from './pixel';
import { C } from './theme';
import { Girder } from './ui';

const LADDER_HEIGHT = 110;

export function LadderScene() {
  return (
    <View style={{ height: 190, marginHorizontal: -24, marginTop: 30 }} accessible={false}>
      {/* Верхня балка: Байт бігає й збирає монети */}
      <CoinRun mascot="byte" style={{ position: 'absolute', top: -26, left: 20, width: '62%' }} />
      <Girder style={{ position: 'absolute', top: 30, left: 0, width: '68%' }} />

      {/* Драбина й Пікс, що лізе нею */}
      <View style={{ position: 'absolute', top: 40, left: '52%', width: 30, height: LADDER_HEIGHT, borderLeftWidth: 4, borderRightWidth: 4, borderColor: C.cyan }}>
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} style={{ position: 'absolute', top: 10 + i * 17, left: 0, right: 0, height: 4, backgroundColor: C.cyan }} />
        ))}
      </View>
      <View style={{ position: 'absolute', top: 40 + LADDER_HEIGHT - 34, left: '52%', marginLeft: -1 }}>
        <Climber mascot="pix" height={LADDER_HEIGHT - 20} />
      </View>

      {/* Серце-«бонус» */}
      <View style={{ position: 'absolute', top: 124, right: 46 }}>
        <Pulse><PixelIcon name="heart" color={C.red} size={27} /></Pulse>
      </View>
      <View style={{ position: 'absolute', top: 96, right: 30 }}>
        <Blink delay={400}><PixelIcon name="star" color={C.yellow} size={12} /></Blink>
      </View>
      <Girder style={{ position: 'absolute', top: 152, left: 0, right: 0 }} />
    </View>
  );
}
