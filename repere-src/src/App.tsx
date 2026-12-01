import { ProviderGate } from './components/ProviderGate';
import { useProgress } from './game/progress';
import { canGoBack, useRoute } from './router';
import { Countries, CountrySheet } from './screens/Countries';
import { FreeWalk } from './screens/FreeWalk';
import { FreeWalkSetup } from './screens/FreeWalkSetup';
import { Home } from './screens/Home';
import { MovementTest } from './screens/MovementTest';
import { ProgressScreen } from './screens/ProgressScreen';
import { Quiz } from './screens/Quiz';

export function App() {
  const [route, go] = useRoute();
  const { progress, answer, reset } = useProgress();
  const home = () => go({ name: 'home' });
  // Retour : page précédente si on vient de l'appli, sinon (lien direct) l'accueil.
  const back = () => (canGoBack() ? history.back() : home());

  switch (route.name) {
    case 'free-setup':
      return <FreeWalkSetup countryId={route.countryId} go={go} back={back} />;
    case 'free':
      return (
        <ProviderGate onBack={back}>
          <FreeWalk key={`${route.countryId}/${route.city ?? ''}`} countryId={route.countryId} cityName={route.city} back={back} />
        </ProviderGate>
      );
    case 'quiz':
      return (
        <ProviderGate onBack={home}>
          <Quiz progress={progress} onAnswer={answer} back={home} />
        </ProviderGate>
      );
    case 'countries':
      return <Countries progress={progress} go={go} back={home} />;
    case 'country':
      return <CountrySheet id={route.countryId} progress={progress} go={go} back={back} />;
    case 'progress':
      return <ProgressScreen progress={progress} reset={reset} go={go} back={home} />;
    case 'essai':
      return (
        <ProviderGate onBack={home}>
          <MovementTest onBack={home} />
        </ProviderGate>
      );
    default:
      return <Home progress={progress} go={go} />;
  }
}
