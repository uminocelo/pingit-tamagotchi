# Pingit Tamagotchi

A browser playground starring the pixel pet from Pingit Skyrunner.
Run `python3 -m http.server 8080 --bind 127.0.0.1` here and visit
http://127.0.0.1:8080. Run `node test.js` for game logic checks.

Controllers work too. Move with the stick or D-pad and press A to select.

Play to earn snacks, feed to restore fullness and nap to recover energy.
Each successful play or feed earns one skill point and one XP. Every five
XP adds a level. Buy the upper skill before the lower one in each branch.

Sync requests the latest page of up to 100 public GitHub events for a
username. The first sync counts existing events too. Activity can lag,
and events outside that page may be missed. No login or ownership check.
Guest and profile saves are independent, local to this browser and origin.
Clearing site data resets progress. No cloud backup or anti-cheat.

## Web API experiments

- Inspect IndexedDB in DevTools. Each action reads and writes one pet
  atomically. Sync also checks the events store by [username, event ID].
  History grows with activity but normal care never loads it.
- Open two tabs on one pet. BroadcastChannel tells the other tab to
  refresh after commit. localStorage remembers only the last profile.
- Hide the page and return. Elapsed time drives stat changes without
  simulating missed frames. Visible pages refresh once per minute.
- Block storage to try temporary in-memory play. Disable networking to
  test sync failure while keeping the current pet playable.

When launched from Pingit, the hub supplies pinmon's appearance and selects
a separate save for the signed-in identity. An empty slot can copy a matching
standalone pet and its event history. This leaves the original intact.
Care XP and GitHub evolution XP are independent.
Pingit also counts Sparks and pinmon's level. Its `setSparks` call replaces the
GitHub pantry with a Feed a Spark button and shows that level. Skills are learned
in Pingit's skill tree, which `setSkills` passes to the game. Skills that a pet
learned with care points stay.
