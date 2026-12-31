import { useEffect, useRef } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useDailyLevel } from '../app/dailyLevel';
import { keepOrigin } from '../app/places';
import { pickQuick, startQuick } from '../app/quick';
import { useRecords } from '../app/records';

/** The old page of ways to play: they are all behind the big button at home. */
export function PlayMenu() {
  const [params] = useSearchParams();
  // Links from before pointed at the games themselves.
  return <Navigate to={params.has('open') || params.has('cat') ? `/games/free?${params}` : '/?play'} replace />;
}
/** Straight into a quick game. */
export function QuickStart() {
  const navigate = useNavigate(), records = useRecords(), [d] = useDailyLevel(), once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    keepOrigin('/');
    void startQuick(pickQuick(records, d)).then((to) => navigate(to, { replace: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
