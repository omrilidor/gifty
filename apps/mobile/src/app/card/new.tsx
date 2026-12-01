import { router } from 'expo-router';
import { CardForm } from '../../components/CardForm';
import { useCards } from '../../state/CardsContext';

export default function NewCardScreen() {
  const { addCard } = useCards();
  return (
    <CardForm
      onSubmit={async (input) => {
        const card = await addCard(input);
        router.replace({ pathname: '/card/[id]', params: { id: card.id } });
      }}
    />
  );
}
