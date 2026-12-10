import { ArrowRight, FileUp, History, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BuildIdentity } from '@/components/ui/build-identity';
import { APP_TEXT } from '@/config/ui';
import './home-screen.css';
interface HomeScreenProps {
  date: string;
  canResume: boolean;
  canOpenHistory: boolean;
  onResume: () => void;
  onNewService: () => void;
  onImport: () => void;
  onHistory: () => void;
}
export const HomeScreen = ({ date, canResume, canOpenHistory, onResume, onNewService, onImport, onHistory }: HomeScreenProps) => (
  <section className="tipout-home" aria-labelledby="get-started">
    <img className="tipout-home-logo bee-emblem" src={`${import.meta.env.BASE_URL}bee.png`} width={144} height={144} alt="Tipout Studio bee emblem" loading="eager" decoding="async" />
    <span className="eyebrow">{APP_TEXT.title}</span>
    <BuildIdentity />
    <h1 id="get-started">Get started</h1>
    <div className="tipout-home-actions">
      <Button onClick={onNewService}><Plus size={20} aria-hidden="true" /> Start new service</Button>
      <Button variant="outline" onClick={onImport}><FileUp size={20} aria-hidden="true" /> Import JSON file</Button>
      {canResume && <Button variant="outline" onClick={onResume}><ArrowRight size={20} aria-hidden="true" /> Resume service · {date}</Button>}
      {canOpenHistory && <Button variant="ghost" onClick={onHistory}><History size={18} aria-hidden="true" /> Saved services</Button>}
    </div>
  </section>
);
