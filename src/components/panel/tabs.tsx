import { Heart, MessageCircle, Plus, Users, type LucideIcon } from 'lucide-react';

interface TabsProps {
  readonly current: string;
  readonly newComments: number;
  readonly newLikes: number;
  readonly requests: number;
}

/** Main screens, within reach of the thumb. */
export function Tabs({ current, newComments, newLikes, requests }: TabsProps) {
  const tabs: { screen: string; label: string; count: number; Icon: LucideIcon }[] = [
    { screen: '', label: 'Ekle', count: requests, Icon: Plus },
    { screen: 'yorumlar', label: 'Yorumlar', count: newComments, Icon: MessageCircle },
    { screen: 'begeniler', label: 'Beğeniler', count: newLikes, Icon: Heart },
    { screen: 'arkadaslar', label: 'Arkadaşlar', count: 0, Icon: Users },
  ];
  return (
    <nav className="panel-tabs" aria-label="Panel">
      {tabs.map(({ screen, label, count, Icon }) => (
        <a key={screen} href={`#/${screen}`} aria-current={screen === current ? 'page' : undefined}>
          <span className="panel-tab-icon">
            <Icon aria-hidden="true" />
            {count > 0 && <b aria-hidden="true">{count > 99 ? '99+' : count}</b>}
          </span>
          {label}
          {count > 0 && <span className="sr-only">, {count} yeni</span>}
        </a>
      ))}
    </nav>
  );
}
