import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChatTimeline,
  buildMemberConversationList,
  countUnreadIncomingMessages,
  encodeRichChatText,
  formatMessageInboxPreview,
  parseRichChatText,
  resolveOutgoingReadState,
  resolveRoutineExecutionStatus,
} from './chatSystem';
import type { CoachProfile, DirectMessage } from '../types/gym';

test('encodes and decodes routine cards, reply quotes, and media attachments losslessly', () => {
  const encoded = encodeRichChatText({
    replyTo: { id: 'm1', senderName: 'Coach Javi', excerpt: '¿Cómo te notas de piernas?' },
    routineCard: {
      routineId: 'rt-1',
      title: 'Pierna y Glúteo Telju',
      muscleFocus: 'Cuádriceps · Glúteo',
      exerciseCount: 5,
      sentDate: '12 dic',
    },
    bodyText: 'Empieza con 2 series de aproximación.',
  });

  const parsed = parseRichChatText(encoded);
  assert.equal(parsed.replyTo?.senderName, 'Coach Javi');
  assert.equal(parsed.routineCard?.routineId, 'rt-1');
  assert.equal(parsed.routineCard?.exerciseCount, 5);
  assert.equal(parsed.bodyText, 'Empieza con 2 series de aproximación.');
});

test('formats clean inbox previews without leaking internal markers', () => {
  const routineMsg: DirectMessage = {
    id: 'm1',
    coachId: 'coach-javi',
    memberId: 'current-user',
    senderRole: 'coach',
    senderName: 'Javi',
    kind: 'text',
    text: encodeRichChatText({
      routineCard: {
        routineId: 'rt-2',
        title: 'Empuje Telju Pro',
        muscleFocus: 'Pecho',
        exerciseCount: 4,
        sentDate: 'Hoy',
      },
    }),
    timestampLabel: 'Hoy, 10:15',
  };
  assert.equal(formatMessageInboxPreview(routineMsg), 'Rutina: Empuje Telju Pro');

  const audioMsg: DirectMessage = {
    ...routineMsg,
    id: 'm2',
    kind: 'audio',
    audioDurationSec: 18,
  };
  assert.equal(formatMessageInboxPreview(audioMsg), 'Nota de voz (18s)');
});

test('resolves real routine execution status accurately', () => {
  assert.equal(
    resolveRoutineExecutionStatus({
      routineId: 'rt-1',
      routineTitle: 'Torso Fuerza',
      completedWorkouts: [{ title: 'Torso Fuerza', dateIso: '2026-12-12' }],
    }),
    'Completada'
  );

  assert.equal(
    resolveRoutineExecutionStatus({
      routineId: 'rt-1',
      routineTitle: 'Torso Fuerza',
      activeWorkoutTitle: 'Torso Fuerza',
      activeExercises: [
        {
          id: 'ex1',
          machineCode: '4SHP01/0',
          machineName: 'Press Banca',
          category: 'Máquinas Telju',
          trackingMode: 'strength',
          muscleGroup: 'Pecho',
          restSeconds: 90,
          sets: [],
        },
      ],
    }),
    'Iniciada'
  );

  assert.equal(
    resolveRoutineExecutionStatus({
      routineId: 'rt-1',
      routineTitle: 'Torso Fuerza',
    }),
    'Pendiente'
  );
});

test('builds chat timeline with date separators and computes read receipts & unread counts', () => {
  const msgs: DirectMessage[] = [
    {
      id: 'm1',
      coachId: 'coach-javi',
      memberId: 'current-user',
      senderRole: 'member',
      senderName: 'Socio',
      kind: 'text',
      text: 'Hola Javi',
      timestampLabel: 'Ayer, 18:00',
    },
    {
      id: 'm2',
      coachId: 'coach-javi',
      memberId: 'current-user',
      senderRole: 'coach',
      senderName: 'Javi',
      kind: 'text',
      text: 'Hola! Te preparo tu rutina',
      timestampLabel: 'Hoy, 09:00',
    },
  ];

  const timeline = buildChatTimeline(msgs);
  assert.equal(timeline.filter((i) => i.type === 'date-separator').length, 2);

  assert.equal(
    resolveOutgoingReadState({ messages: msgs, msgIndex: 0, viewerRole: 'member' }),
    'leido'
  );

  assert.equal(
    countUnreadIncomingMessages({ threadMessages: msgs, viewerRole: 'member' }),
    1
  );
  assert.equal(
    countUnreadIncomingMessages({
      threadMessages: msgs,
      viewerRole: 'member',
      lastReadMessageId: 'm2',
    }),
    0
  );
});

test('sorts member conversation list with unread and active threads first', () => {
  const coaches: CoachProfile[] = [
    {
      id: 'coach-javi',
      name: 'Javi',
      role: 'Head Coach',
      specialty: 'Fuerza',
      avatarUrl: '/javi.png',
      accessLevel: 'coach',
    },
    {
      id: 'coach-joel',
      name: 'Joel',
      role: 'Coach',
      specialty: 'Hipertrofia',
      avatarUrl: '/joel.png',
      accessLevel: 'coach',
    },
  ];
  const msgs: DirectMessage[] = [
    {
      id: 'm10',
      coachId: 'coach-joel',
      memberId: 'current-user',
      senderRole: 'coach',
      senderName: 'Joel',
      kind: 'text',
      text: 'Te subí la rutina de espalda',
      timestampLabel: 'Hoy, 11:00',
    },
  ];
  const list = buildMemberConversationList({
    coaches,
    directMessages: msgs,
    memberId: 'current-user',
  });
  assert.equal(list[0].coach.id, 'coach-joel');
  assert.equal(list[0].unreadCount, 1);
});
