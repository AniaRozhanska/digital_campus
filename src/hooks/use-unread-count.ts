import { useEffect, useState } from 'react';
import { countUnread, subscribeToMessages } from '../lib/messages';
import { supabase } from '../lib/supabase';

// Кількість непрочитаних повідомлень, яка оновлюється сама.
export function useUnreadCount() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      countUnread()
        .then(n => { if (active) setCount(n); })
        .catch(() => { if (active) setCount(0); });
    };

    refresh();
    const unsubscribe = subscribeToMessages(refresh);
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => refresh());

    return () => {
      active = false;
      unsubscribe();
      subscription.unsubscribe();
    };
  }, []);

  return count;
}