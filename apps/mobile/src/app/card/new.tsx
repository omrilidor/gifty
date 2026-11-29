import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { CardForm, type CardPrefill } from '../../components/CardForm';
import { useCards } from '../../state/CardsContext';
import { useInbox } from '../../state/Inbox';

export default function NewCardScreen() {
  const { addCard } = useCards();
  const inbox = useInbox();
  // Opened from the "From Gmail" list: start from that email.
  const { inboxId } = useLocalSearchParams<{ inboxId?: string }>();
  const [prefill] = useState<CardPrefill | undefined>(() => {
    const item = inboxId ? inbox.get(inboxId) : undefined;
    if (!item) return undefined;
    return {
      fields: item.fields,
      source: 'gmail',
      sourceHash: item.sourceHash,
      readUrl: item.fields.redeemUrl ?? item.links[0],
      receivedBy: item.receivedBy,
    };
  });

  return (
    <CardForm
      prefill={prefill}
      onSubmit={async (input) => {
        const card = await addCard(input);
        if (inboxId && prefill) inbox.markAdded(inboxId, card.id);
        router.replace({ pathname: '/card/[id]', params: { id: card.id } });
      }}
    />
  );
}
