# Rivetjaw Orks 0.3.5

A hostile Dropnauts faction built around salvage crews, fast cleaver charges and a hunt for a named Warboss. Each crew welds a pair of jaws onto whatever still runs. Look for red armour, yellow shoulder plates and green triangles on the galaxy map.

## Getting started

1. Keep a separate save from before enabling the mod. If installing from the ZIP, extract the `local.rivetjaw` folder into the directory opened by **Mods → Open mods folder**. Check for `mods/local.rivetjaw/mod.json`.
2. Enable **Rivetjaw Orks**. Choose **Run Code** for Warboss hunts, Waaagh progression and the Grindstone Rok, then **Reload mods**. Dropnauts may ask again after an update.
3. Load a campaign. Press **Alt+Shift+O** or choose **Orks** on the command wheel to open the hunt board. You can move, fold and close the panel. To change the shortcut, find **Toggle Rivetjaw Warboss Hunts** under **Settings → Controls → Mods**. Earlier game builds without mod panels still use **Ctrl+Shift+O**.
4. Choose a listed system and deploy at an outdoor FOB or settlement. The board shows the boss, kill count and countdown for each system.

**New campaigns** can have up to three Rivetjaw systems. The game chooses from eligible Lost, Raider and Frontier territory. The normal faction, uniforms, guns, garrisons and vehicles are data patches and work with code turned off.

**Existing campaigns** keep their owners. With code allowed and no Rivetjaw territory, one crew hunts in a Raider system, then looks for a Lost or Frontier system if needed. Home systems, anchors and systems with established outposts are excluded when choosing the destination. If none qualify, the board will be empty. Start a new campaign for faction territory.

## Intercepting the Grindstone Rok

Hold orbit over the planet shown on the hunt board until the countdown ends. The Rok arrives alone. About ten seconds after weapons go live, two Snagtooth fighters launch from its hangar. The Rok can launch another pair every 24 seconds, up to **six active fighters**. With an intact hangar and no losses, all three pairs will be airborne within the first minute. A damaged hangar slows the cycle.

Each Snagtooth has 90 hull, twin guns and a fast strafing attack. Target the Rok’s **Hangar** to stop replacements. Fighters already in flight keep attacking. Destroy the Rok to stop the landing. Withdrawing while it survives lets the Orks land.

Rivetjaw worlds and army victories increase Waaagh strength. Expect faster launches between invasions, more armies and heavier ground attacks. Kill a local Warboss to break his crew’s hold on its conquests. Existing garrisons may remain. A powered Soylent machine accepts fallen Orks, including the Warboss.

## Drawing out a Warboss

| Stage | Trigger | What to expect |
| --- | --- | --- |
| Scrap scouts | Two minutes on the ground | Up to six attackers on Recruit. Runts flank while Hook Boys close. |
| Gun mob | Five Rivetjaw deaths in the system | Up to eight on Recruit. Find the yellow shoulder plates and the rocket packs first. |
| Warboss | Twelve deaths in total | One named boss with up to seven escorts on Recruit. Track his remaining HP on the board. |

The table shows starting numbers. Each Waaagh rank above Scrap Mob adds two attackers and cuts ten seconds off the 90-second interval between parties. Veteran adds another two escorts and Ironclad adds four. Crowded or obstructed approaches can reduce the number that gets through. A new stage gives you 30 seconds to regroup. Killing the local garrison early can advance the stage while the initial two-minute clock runs.

The hunt clock runs while a squad member is outside. It pauses for normal waves, extraction, indoor maps and time away. The initial delay applies only to hunt parties. The system's garrison, other enemies and orbital raids keep their own schedules.

Changing landing sites in the same system preserves the hunt. If the boss survives your withdrawal, his last recorded HP carries into the next encounter. Kill him once to end special attacks across that system. Surviving escorts and the ordinary faction forces can still fight.

## Field guide

| Target | Tell | Tactic |
| --- | --- | --- |
| Runt Sneak | Small frame, machine pistol | Keep a clear lane down each flank. |
| Hook Boy | Red shoulder plate, hooked cleaver | Fire across the approach before the charge reaches cover. |
| Rattle Boy | Drum rifle | Engage beyond 28 metres. |
| Belt Lugger | Twin barrels, yellow armour | Use hard cover to break up long bursts. |
| Boiler Bomber | Three red warheads | Spread the squad out and keep vehicles clear. |
| Ironjaw Bruiser | Steel jaw, striped hammer | Concentrate fire while he crosses open ground. |
| Warboss | Horned helmet and jaw banner | Keep moving. The hammer reaches 2.45 metres. |
| Skid Truck | Six wheels, twin barrels | Watch for passengers. |
| Kiln Tank | Tracks and a long cannon | Bring anti-armour weapons. |

The two vehicles belong to regular Rivetjaw forces. The timed hunt parties travel on foot. These weapons and vehicles belong to the enemy.

## Compatibility

Rivetjaw adapts the encounter clock, seeded wave rolls, boss tracking and field guide from Voraxis Hive 1.0.11. It runs independently or alongside the Hive. Its own data lives under `local.rivetjaw`, and hunt progress is stored in `mod:local.rivetjaw:hunts`. The mod adds no landing sites and makes no changes to the player's squad or orbital raid settings.

Version 0.3.5 restores Waaagh progression, conquest, the Grindstone Rok, its fighters and smooth models on Steam build 27744807 (`0.1.0+20261228.2216.9efecc7e`). It keeps the previous build mappings, balance, models and campaign fields. After updating, check code permission and open the hunt board to see Waaagh points, Rok status and the fighter count during interception.

The ships, vehicles and weapons use rounded Blender meshes and smooth shading. The Rok has a sculpted rock hull, and the Snagtooth has a bubble canopy and twin turbine intakes. The seven infantry roles wear curved armour on the game’s animated bodies. With scripts off or the prop builder unavailable, Dropnauts uses the simpler JSON models.

Galaxy war and orbital encounters rely on private game functions. If the game module or its exports are unfamiliar, the mod skips those features and warns you. The faction data and local hunt code still load. Tactical arrivals and enemy spawning also use game internals that may change. Check **Mods → Show Problems** after an update.

For co-op, everyone needs matching versions, files, mod order and script permissions. Live multiplayer and long campaign balance have yet to be tested. To return to a campaign without Rivetjaw content, disable the mod, reload and open your pre-mod save.
