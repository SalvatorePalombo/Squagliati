# Squagliati: what each value in config.json means
- `seed`: every gameplay random call reads rng(), seeded from this (or ?seed= in the address)

## Arena
- `arenaRadius`: units; past it is the sea
- `seaPenalty`: hp lost falling in the sea
- `seaRespawn`: s in the water before popping back

## Movement and shove
- `moveSpeed`: units/s top speed
- `accel`: units/s² toward the stick
- `friction`: 1/s velocity damping with no input
- `shoveDash`: units/s burst forward on shove
- `shoveTime`: s the dash can hit
- `shoveForce`: units/s knock given to who you hit
- `shoveCooldown`: s
- `stunTime`: s with no control after being hit
- `bodyRadius`: units
- `bumpBounce`: units/s push apart on plain bumps

## Melting
- `hpPerScoop`: hp; 3 scoops = ~100
- `meltSun`: hp/s lost in the sun at round start
- `meltShade`: share of sun melt still lost in shade
- `heatRamp`: +share of melt per second of round
- `lateSunRound`: from this round the sun bites harder
- `trailingBonus`: extra hp (a scoop) for whoever trails

## Shade
- `cloudSize`: units, long radius of a cloud shadow
- `umbrellaSize`: units, radius of the umbrella shade
- `cloudSpeed`: units/s
- `umbrellaHopEvery`: s between umbrella moves
- `umbrellaHopTime`: s the move takes
- `shrinkPerRound`: shade lost per round after the 1st
- `minShade`: smallest shade scale
- `speedPerRound`: cloud speed gained per round

## Match
- `introTime`: s the round goal shows
- `winnerTime`: s of the winner moment
- `boardTime`: s the scoreboard shows
- `joinCountdown`: s on the title once someone joined

## Palloncino
- `fuseMin`, `fuseMax`: s a balloon lasts before it pops, picked at random between them
- `fuseShrink`: share of the fuse lost each Palloncino round after the first
- `liftTime`: s of holding to float all the way up
- `liftDrift`: lift past which the wind pushes the holder toward the sea
- `driftSpeed`: units/s of that push at full lift
- `passImmune`: s the giver cannot get the balloon straight back (a touch passes it; so does a landed shove)
- `holderSpeed`: speed multiplier for whoever holds the balloon (the chaser is a little faster)
- `botChaseLag`: share of the time a bot holding the balloon hesitates instead of chasing
- `balloonGap`: s between a pop and the next balloon
- `trailingSpeed`: speed multiplier for whoever trails, in Palloncino rounds

## Feel
- `hitStop`: s the whole match freezes when a shove lands
- `shakeOnHit`: units the camera shakes on a landed shove

## Bots
- `botThink`: s between bot decisions
- `botAimError`: radians of shove aim error
- `botShoveRange`: units
- `botLookAhead`: s they predict shade motion
