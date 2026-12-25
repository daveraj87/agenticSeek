import { replyText, isRepeatReply } from './replies';

test('hides block markers and keeps the words', () => {
  expect(replyText('Saving it now.\nblock:0', {})).toBe('Saving it now.');
});

test('says what happened when the reply is only a marker', () => {
  expect(replyText('block:0', { 0: { success: true } })).toBe('Done.');
  expect(replyText('block:0', { 0: { success: false } })).toMatch(/didn't work/);
  expect(replyText('', {})).toBe('');
});

test('shows the same words again for a new question, but not twice for one', () => {
  const messages = [
    { type: 'user', content: 'save milk' },
    { type: 'agent', content: 'Done.', uid: 'a' },
    { type: 'user', content: 'save eggs' },
  ];
  expect(isRepeatReply(messages, { content: 'Done.', uid: 'b' })).toBe(false);
  expect(isRepeatReply(messages, { content: 'Done.', uid: 'a' })).toBe(true);
  const answered = [...messages, { type: 'agent', content: 'Done.', uid: 'b' }];
  expect(isRepeatReply(answered, { content: 'Done.', uid: 'c' })).toBe(true);
});
