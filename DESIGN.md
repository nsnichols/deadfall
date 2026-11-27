# Deadfall

Deadfall is an endless side-scrolling cave game with a seed field and a browser-local top-ten scoreboard. The score is the farthest eastward point reached from launch, displayed in meters. A run ends after the hero falls past the bottom edge of the screen. Players can restart the same cave or generate a new seed.

## Hook and movement

The hero starts at rest on the edge of a launch ledge with the hook aimed at the ceiling ahead. Tap Space to fire a visible hook along the reticle or release the current hook. On the ground with the rope detached, Up and Down tilt the aim and Left and Right turn and walk, including up slopes shallower than 80 degrees. Once the hook attaches, the arrows reel and pump even while the hero is touching the ground. Hold Space to aim with the arrows in the air or turn in place on the ground. Releasing Space after using an arrow to aim keeps the aim for the next shot. A Space press without aim input still fires or releases the hook on key-up. Arrows already held when Space is pressed stay out of aim mode until pressed again. The aim retains its elevation when the hero turns. The hook flies until it attaches to solid rock or the player cancels it. Hook travel and rope payout have no maximum length.

The rope is a unilateral distance constraint. It removes outward radial velocity at full extension and leaves tangential velocity intact. Reeling in under tension conserves angular momentum by scaling tangential speed with the change in radius. Paying out while moving away from the anchor under tension trades speed for radius. Paying out while moving toward the anchor creates slack, so the player follows a ballistic arc until the rope catches. Left leans the hero forward and pumps the swing left. Right leans the hero back and pumps the swing right. The impulse follows the swing tangent and is strongest at low speed. Each side can pump once per swing direction. A natural reversal, fresh attachment, or return to rest restores the allowance. Early presses can carry through a reversal. A pump delivered at or just after the turn gets a boost. The boost grows across consecutive successful turns up to a tunable cap and starts over after a missed turn. Pendulum motion loses energy to damping while the rope is taut and settles below the anchor without input. Gravity, hook speed, reel rates, damping, impulse strength and bat difficulty live in a single tuning file.

## Cavern

A seed determines independent sequential cave chunks. The ceiling provides a continuous chain of targets with jagged outcroppings and stalactites. The lower cave alternates between shelves, stalagmites and wide openings into a fatal abyss. The hero and hook check intermediate positions against the rendered rock during movement. The hook latches at the rock surface, and solid terrain can stop reeling from pulling the hero through it. Bats enter after the opening stretch and sever the rope when they cross it, with a flash at the cut. Their density increases with depth. Nearby bats give directional chirps and their eyes are visible in the dark. The cave has procedural drips, and the grapple, movement, aim, and run events have distinct synthesized sounds. Players can mute sound from the header.

## Art

A cave surveyor in an amber helmet, teal coveralls and a red climbing harness swings against charcoal rock, teal underground water and warm mineral glints. An animated headlamp lights a moving cone through the darkness, and bioluminescent mushrooms glow along the ledges. The canvas renders in low resolution with crisp pixels. Independent parallax layers animate drips, rivers and waterfalls. Foreground rock frames the view, and mushrooms and metal veins decorate traversable terrain. Precious metals are scenery for this release.

## Verification

Check deterministic seeds, hook attachment and release, air reattachment, slack and taut reel behavior, directional impulse limits, bat rope cuts, abyss deaths and local score persistence. The game uses plain HTML, CSS and JavaScript and runs without dependencies.
