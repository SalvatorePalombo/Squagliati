# Squagliatela!: what each value in config.json means
- `seed`: every gameplay random call reads rng(), seeded from this (or ?seed= in the address)

## Pubblico
- `crowdGap`: s; after a reaction the crowd ignores anything no bigger for this long, so it never laughs at every shove
- `crowdTension`: s before the end of a timed round (Castelli) when the crowd starts its "uuuh"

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

## Castelli di sabbia (2 contro 2: first with last by wins, a castle a team)
- `castleTime`: s a round lasts; the tallest castle then wins
- `castleDist`: units from the middle to each castle (left and right)
- `castleRadius`: units, the castle's solid footprint
- `castleReach`: units from a castle's edge that count as at it (pour, dig, a landing throw)
- `stealValue`: levels a bucket dug from the rival castle is worth once poured at home
- `bucketSpread`: units from the middle that new buckets appear within
- `bucketCount`: most loose buckets on the sand at once
- `bucketEvery`: s between new buckets
- `pickReach`: units to pick up a bucket by walking over it
- `carrySpeed`: share of top speed while carrying
- `throwDist`: units a thrown bucket flies
- `throwTime`: s it is in the air
- `throwStun`: s a bucket on the head stuns
- `digTime`: s rooted digging a level out of someone's castle
- `botDigWill`: bots dig the leader's castle when it is this share as far as the nearest bucket
- `teamIntroTime`: s the Castelli intro stays up, long enough to read who plays with whom

## Onde
- `jumpSpeed`: units/s straight up when jumping
- `gravity`: units/s² pulling a jump back down (jumpSpeed²/2·gravity is its height)
- `jumpCooldown`: s from one jump to the next
- `jumpClear`: units off the sand that clear a low wave
- `stompReach`: units from someone's middle that a landing still flattens them
- `poundSpeed`: units/s straight down in a ground pound (the action pressed again mid-air)
- `slamReach`: units around a ground pound's landing that the ring of sand reaches (past stompReach)
- `slamPush`: units/s it shoves someone at its inner edge, fading to 0 at its outer edge
- `slamStun`: s it rattles them: no moving, no jumping
- `stompStun`: s stunned by someone landing on you
- `waveFirst`: s to the round's first wave
- `waveEvery`: s between waves at the start; it shrinks by `waveRamp` each second down to `waveEveryMin`
- `waveSpeed`: units/s a wave moves at the start (+2% a second)
- `waveLead`: s a wave is out at sea, in sight, before it reaches the island
- `waveBand`: units, half the width of a high wave's strip
- `highChance`: share of waves that are high
- `doubleAfter`: s into the round from when two waves may come at once
- `lowDrag`: units a low wave drags you before you can move again (near the rim, that is the sea)
- `lowStun`: s stunned by a low wave
- `bandGrow`: share a high wave's strip widens each second of the round
- `botReact`: s before a wave arrives that a normal bot starts to react (easy ones later, tough ones sooner)
- `botAttackGap`: s between a normal bot's attack jumps at a rival (easy ones wait longer, tough ones less)
- `botJumpLead`: s before a low wave arrives that a bot jumps
 (looks only: never gameplay)
- `jellyLean`: units of lean at the top per unit/s² of acceleration: starting tips it back, stopping throws it forward
- `jellyStiff`: 1/s² spring stiffness: higher wobbles faster
- `jellyDamp`: 1/s damping: lower wobbles longer
- `hopHeight`: units each step lifts the character at full speed
- `hopRate`: hops per second at full speed

## Pioggia di pigne (Foresta)
- `coneWarn`: s a cone's shadow shows before it lands
- `coneEvery`, `coneEveryMin`, `coneRamp`: s between cones at the start, the shortest, and how much shorter per second of round
- `coneRadius`: how far from where it lands a cone hits; `coneBigSize` times that for a big one
- `coneAim`: chance a cone is aimed at someone (where they will be), not anywhere
- `conePush`, `coneStun`: the knock and the daze of a hit (a hit costs a scoop, `hpPerScoop`)
- `coneBigAfter`, `coneBigChance`: big cones only after this many s, with this chance each

## Un, due, tre… Gufo! (Foresta)
- `owlAwayMin`/`owlAwayMax`: s the owl looks away (anyone may move)
- `owlTurn`: s it takes to turn round: the warning
- `owlWatchMin`/`owlWatchMax`: s it watches; `owlGrace`: s at the start of a watch nobody is judged (reaction time)
- `owlStill`: speed (units/s) above which one is seen moving and sent back to the start, dazed `owlCaughtStun` s
- `owlSpeed`: everyone walks on tiptoe here, times `moveSpeed`, so the owl turns a few times before anyone arrives
- `owlReach`: how near the owl one must get to win; `owlTime`: s before the nearest wins anyway

## Lucciole (Foresta)
- `flyCount`, `flyEvery`: fireflies about at most, and s between new ones
- `flyReach`: how near one must get to catch one; `flySpeed`: how fast they drift
- `flyTime`: s the round lasts: the fullest jar wins
- `flyDrop`: share of the jar spilled by a shove or a fall in the stream; `flyFree`: s a spilled firefly cannot be caught (longer for who spilled it)

## Miele e api (Foresta)
- `honeyGoal`: s holding the honey to win; `honeyTime`: s after which the most wins
- `honeySpeed`: the holder's speed, times `moveSpeed`
- `swarmSpeed`: the bees' speed; `swarmReach`: how near they sting; `swarmWait`: s they hover after a sting or a new holder
- `stingStun`: s a sting dazes; `honeyToss`: how fast the pot flies off; `honeyFree`: s before it can be picked up again

## Il Lungomare
- `hubCountdown`: s everyone must stay inside the same hut before its game starts
- `hubCharScale`: how much bigger the characters stand on the Lungomare, next to the huts' doors
