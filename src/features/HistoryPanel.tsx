import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface HistoryPanelProps {
  items: SavedSettlement[];
  onOpen: (state: ServiceState) => void;
  onDelete: (id: string) => void;
}

export const HistoryPanel = ({ items, onOpen, onDelete }: HistoryPanelProps) => (
  <Card className="history-workspace">
    <CardHeader>
      <CardTitle><History className="theme-section-icon" aria-hidden="true" />Saved settlement history</CardTitle>
      <p>Local to this browser. This is not cloud backup.</p>
    </CardHeader>
    <CardContent>
      {items.length ? items.map(item => (
        <div key={item.id} className="history-row">
          <div>
            <strong>{item.state.date}</strong>
            <small>{item.state.servers.length + (item.state.settlementOnlyServers?.length ?? 0)} servers · Saved {new Date(item.at).toLocaleString()}</small>
          </div>
          <div className="action-row">
            <Button size="sm" variant="outline" onClick={() => onOpen(item.state)}>Open</Button>
            <Button size="sm" variant="ghost" onClick={() => onDelete(item.id)}>Delete</Button>
          </div>
        </div>
      )) : <p>No saved settlements yet.</p>}
    </CardContent>
  </Card>
);
