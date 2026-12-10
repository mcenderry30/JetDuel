# Jet Duel ✈️

A 3D jet-fighter dogfight game that runs in the browser on phones, tablets and PCs. I built it as an offline replacement for *Sky Combat 2* after its servers shut down.

**▶ Play it:** https://mcenderry30.github.io/JetDuel/ (turn your phone sideways)

## Features

- **34 detailed 3D aircraft models** of real-world jets: F-22, F-35, F/A-18, Su-35, Su-57, Rafale, Gripen, J-10, MiG-31, B-2 and more
- **Game modes:** team deathmatch, free-for-all, zone control, last squadron and VIP hunt
- **AI bots** that fight on both teams
- **Split-screen** for two players on one device, plus LAN play in the Android build
- **Carrier operations:** catapult launches, a carrier group and warships you can sink
- Missiles, flares, afterburner and animated control surfaces
- Real 3D cockpits (F-14 scan and Gripen) in cockpit view for every jet
- 13 auto-manoeuvres including Cobra, Kulbit, Herbst, Tailslide, Hammerhead, Cuban Eight, Immelmann, Unrestricted Climb, flat and inverted spins
- Cinematic camera when you fly through an explosion, with blast turbulence
- Hangar, levels and medals, with progress saved on the device
- Touch controls on phones, keyboard on PC

## Tech

- **Three.js / WebGL** for 3D rendering, with PBR terrain textures, water and clouds
- **glTF (.glb)** aircraft models, each with its own orientation and landing-gear trim set in `models/models.json`
- Bundled into a single `game.js` with no server needed. Any static host works, including GitHub Pages.
- Built with AI-assisted development, using Claude as a coding partner while I directed the design, features and testing

## Run it locally

```bash
git clone https://github.com/mcenderry30/JetDuel.git
cd JetDuel
python3 -m http.server 8000
# open http://localhost:8000
```

## Credits

The aircraft models are by other 3D artists and used under Creative Commons licences. See [CREDITS.md](CREDITS.md).

## Licence

Game code © 2026 Leigh McEnderry. All rights reserved. The 3D models keep their own licences (see CREDITS.md).
