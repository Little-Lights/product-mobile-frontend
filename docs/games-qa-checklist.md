# Learn games beta checks

Run `npm run test:games`, `npx tsc --noEmit` and `npx expo lint` from the mobile project. The game tests check generated content, answers, difficulty, drawing paths and progress. Use the checklist below to verify the experience on iOS and Android. Leave checks open until observed on device.

## All 35 games

| Topic | Games |
| --- | --- |
| Maths | Count with Pip (all 11 stops), Which Bowl Has More, Number Hop, Pip's Picnic, Trace Numbers, Bigger Number, Missing Number, Fair Sharing, Balance It, Pip's Shop |
| Reading | Spelling, Rhyme Time, Big & Small Letters, Build a Word, Trace, Letter Sounds, First Words, Guess |
| Shapes | Shape Match, Smallest to Biggest, Trace Shapes |
| Thinking and creativity | Pip's Maze, Memory Garden, Float or Sink, What Comes Next, Draw with Pip |
| Picture World | Fruits, Vegetables, Animals, Vehicles, Colours, Body Parts, At Home, Letters A-Z, Numbers |

## Repeat for each game

Test Play together and the child handoff at 360 × 780 and 412 × 915. Repeat with larger system text and with VoiceOver or TalkBack.

- [ ] Open the selected game from Learn. Confirm the title, art, child and difficulty. Removed games stay hidden.
- [ ] Confirm the start, first/then strip, trail, hint, break and pause are clear. Switch animals, trains and dinosaurs. Check button positions, theme persistence and labels after reopening.
- [ ] Play with reading assistance and pictures alone. Check the picture names, text spacing, descenders, line wrapping and speech. Verify there is no voice input requirement, surprise audio, countdown pressure or error sound.
- [ ] Listen replays the current instruction. Turning on read-aloud speaks the next one. Pause, exit and movement breaks interrupt speech and progression.
- [ ] Try an incorrect choice. Check gentle feedback, unchanged choices and no extra star. Pick-one questions offer two options. Check the separate multi-tile boards for reachable controls.
- [ ] Time a starter round with a child. Aim for 1 to 3 minutes without rushing. Check the finish screen, harder next level and replay after level 3.
- [ ] Test Easier and Harder, relaunch and switch children. Confirm progress stays with the right child and the handoff requires the grown-up code to exit.

## Specific interactions

- [ ] Count with Pip shows the demonstration, guided counting and independent play. Check each next target, replay, the two baskets, missing stones and progress across all 11 stops.
- [ ] Verify concrete quantities against numbers in dots, ten-frames, Pip's spikes, bowls, sharing, the shop and backwards hops. Check both directions in size ordering.
- [ ] Check rhyming pictures, repeated letters in words, and the listen, choose and trace sequence in Letter Sounds.
- [ ] Trace letters, numbers and shapes by finger and by tap. Lift and resume, reset a stroke and check that misses cannot skip a board.
- [ ] Draw with Pip has three pictures per level. Trace the outline, add a dot or a line, undo it and finish the picture. Check that marks stay local.
- [ ] Test maze edges, memory mismatches and hints, Float or Sink action positions, and the missing pattern.
- [ ] Open each Picture World card directly. Try Look and learn and both play modes. Match pictures, then identify names, then follow the harder clue.

## Server integration

Deploy the updated play session API and run `scripts/seed_learn_games.py` in the backend environment before verifying synced progress. Use a test child.

- [ ] Check five solved boards per level, four for Trace Numbers, three for Draw with Pip and one for Memory Garden. Confirm retries cannot inflate stars. Check a completed level and its bonus after refreshing the catalog.
- [ ] Verify local play without a connection and check play events for personal data. Verify an older client can still finish a round.
