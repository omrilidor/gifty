import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import { CardForm } from '../../../components/CardForm';
import { t } from '../../../lib/i18n';
import { useCards } from '../../../state/CardsContext';

export default function EditCardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getCard, updateCard } = useCards();
  const card = getCard(id);
  if (!card) return <Text style={{ padding: 24 }}>{t('notFound')}</Text>;
  return (
    <CardForm
      initial={card}
      onSubmit={async (input) => {
        await updateCard(card.id, input);
        router.back();
      }}
    />
  );
}
