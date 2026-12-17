// BOID OBJECT STRUCTURE
// {
//   "position": vector2D,
//   "moving_direction": vector2D,
//   "seeking_direction": vector2D,
//   "is_visible": int # Contains the last frame the boid were visible to another boid
// }

let boids = []
let cells = {}

let cell_division = 256 // fx 4 = 1/4, so 4 sells in total
let search_radius

const separation = .3
const alignment = .05
const cohesion = .02

const view_distance = 35
const inner_view_distance = 10
const fov = 360
const separation_distance = 8

const wall_avoidance = .4
const wall_view_distance = view_distance

const speed = 80 / 60
const size = 2

const total_boids = 3000

let fps
let smoothed_fps = -1;

function get_cell_key(vector) {
    let cx = Math.floor(vector.x / (width / sqrt(cell_division)));
    let cy = Math.floor(vector.y / (height / sqrt(cell_division)));

    return `${cx};${cy}`;
}

function get_surrounding_boids(cell, size) {
    let bs = []
    let [cx, cy] = cell.split(';').map(Number);

    for (let yo = -size; yo <= size; yo++) {
        for (let xo = -size; xo <= size; xo++) {
            let c = cells[`${cx + xo};${cy + yo}`];
            if (c) bs.push(...c.boids);
        }
    }
    return bs
}

function avoidWalls(boid) {
    let position = boid.position;
    let direction = boid.moving_direction.copy().normalize();

    let vertical_wall_distance = Infinity;
    let horizontal_wall_distance = Infinity;

    // Calculate distance to vertical walls
    if (direction.x > 0)
        vertical_wall_distance = (width - position.x) / direction.x;

    if (direction.x < 0)
        vertical_wall_distance = -position.x / direction.x;

    // Calculate distance to horizontal walls
    if (direction.y > 0)
        horizontal_wall_distance = (height - position.y) / direction.y;

    if (direction.y < 0)
        horizontal_wall_distance = -position.y / direction.y;

    // Find distance to the first wall
    let wall_distance = Math.min(
        vertical_wall_distance,
        horizontal_wall_distance
    );

    if (wall_distance >= wall_view_distance)
        return createVector(0, 0);

    // Find the direction away from the wall
    let avoidance_direction;

    if (vertical_wall_distance < horizontal_wall_distance) {
        avoidance_direction = createVector(-Math.sign(direction.x), 0);
    } else {
        avoidance_direction = createVector(0, -Math.sign(direction.y));
    }

    // Calculate avoidance strength
    let avoidance_strength = 1 - wall_distance / wall_view_distance;

    return avoidance_direction
        .mult(avoidance_strength)
        .mult(wall_avoidance);
}

function setup() {
    randomSeed(12)
    createCanvas(windowWidth, windowHeight);

    search_radius = Math.ceil(
        view_distance / Math.min(
            width / sqrt(cell_division),
            height / sqrt(cell_division)
        )
    );

    for (let _ = 0; _ < total_boids; _++) {
        boids.push({
            'position': createVector(random(width), random(height)),
            'moving_direction': createVector(random(-1, 1), random(-1, 1)),
            'seeking_direction': createVector(),
            'is_visible': -1
        })
    }

    for (let cy = 0; cy < sqrt(cell_division); cy++) {
        for (let cx = 0; cx < sqrt(cell_division); cx++) {
            cells[`${cx};${cy}`] = {
                'boids': []
            }     
        }
    }
}

function processBoid(boid, boids) {
    let visible_boids = []
    let average_position = createVector(0, 0)
    let average_moving_direction = createVector(0, 0)
    let separation_direction = createVector(0, 0);

    boids.forEach(b => {
        if (b === boid) return;

        let distance = p5.Vector.dist(boid.position, b.position)
        if (distance > view_distance) return

        let direction = p5.Vector.sub(b.position, boid.position);
        let angle = boid.moving_direction.angleBetween(direction);
        if (
            distance > inner_view_distance &&
            abs(angle) > radians(fov / 2)
        ) return;

        visible_boids.push(b)
        average_position.add(b.position)
        average_moving_direction.add(b.moving_direction)

        if (distance < separation_distance && distance > 0) {
            separation_direction.add(
                p5.Vector
                    .sub(boid.position, b.position)
                    .normalize()
                    .mult(1 - distance / separation_distance)
            );
        }

        b.is_visible = frameCount
    });

    boid.seeking_direction.set(0, 0);
    if (visible_boids.length === 0) return;

    average_position.div(visible_boids.length);
    average_moving_direction.div(visible_boids.length)

    boid.seeking_direction = p5.Vector
    .sub(average_position, boid.position)
    .div(view_distance)
    .mult(cohesion)
    .add(
        p5.Vector
            .sub(average_moving_direction, boid.moving_direction)
            .mult(alignment)
    )
    .add(
        separation_direction.mult(separation)
    )
    .add(
        avoidWalls(boid)
    );

}

function moveBoid(boid) {
    boid.moving_direction.add(boid.seeking_direction);

    boid.moving_direction.setMag(
        constrain(boid.moving_direction.mag(), 0.5, 1.5)
    );

    boid.position.add(
        p5.Vector.mult(boid.moving_direction, speed)
    );

    boid.position.x = constrain(boid.position.x, 0, width - 0.001);
    boid.position.y = constrain(boid.position.y, 0, height - 0.001);
}

function drawBoid(boid, show_direction, show_fov, show_visibility) {
    if (show_visibility) 
        if (boid.is_visible === frameCount) fill('#34d10d')
        else fill('#d10d0d')
    else fill('#d1b00d')
    noStroke()

    push();

    translate(boid.position.x, boid.position.y);
    rotate(boid.moving_direction.heading());

    triangle(
        size,  0,  // Front
        -(size*1.6), -size,  // Back left
        -(size*1.6),  size   // Back right
    );

    pop();

    if (show_direction) {
        stroke('#cb0dd1')
        strokeWeight(2)
        line(
            boid.position.x, boid.position.y,
            boid.position.x + boid.seeking_direction.x * 100, boid.position.y + boid.seeking_direction.y * 100
        )
    }

    if (show_fov) {
        noStroke()
        fill('#00bbff1e')
        circle(boid.position.x, boid.position.y, inner_view_distance * 2)
        arc(
            boid.position.x,
            boid.position.y,
            view_distance * 2,
            view_distance * 2,
            boid.moving_direction.heading() - radians(fov / 2),
            boid.moving_direction.heading() + radians(fov / 2),
            PIE
        );
    }
}

let frame_times = []
let average_fps = 0

let step = localStorage.getItem('analyze-step')
if (!step) step = -1
step = parseInt(step)
cell_division = (2 + step) ** 2
console.log(cell_division)

function analyze(s, e) {
    frame_times.push(e - s)
    
    if (frame_times.length === 225) {
        noLoop();
        average_fps = Math.sumPrecise(frame_times.slice(-50)) / 50
        console.log(average_fps)
        localStorage.setItem('analyze-avg_fps-'+cell_division, average_fps)
        step += 1
        localStorage.setItem('analyze-step', step)
        setTimeout(() => {
            location.reload()
        }, 1000);
    }
}

function draw() {
    fps = frameRate();
    if (Number.isFinite(fps) && fps > 0) {
        if (smoothed_fps === -1) smoothed_fps = fps
        smoothed_fps = lerp(smoothed_fps, fps, 0.05);
    }

    let start = performance.now();
    update();
    render();
    let end = performance.now();
    //analyze(start, end)
}

function update() {
    boids.forEach(b => {
        processBoid(
            b,
            get_surrounding_boids(
                get_cell_key(b.position),
                search_radius
            )
        );
    });

    Object.keys(cells).forEach(ck => {
        cells[ck].boids = []
    });

    boids.forEach(b => {
        moveBoid(b)
        cells[get_cell_key(b.position)].boids.push(b)
    });
}

function render() {
    background(30);

    if (true) {
        Object.keys(cells).forEach(ck => {
            let [cx, cy] = ck.split(';').map(Number);

            let _color = color('#b679fb')
            _color.setAlpha(
                (cells[ck].boids.length / total_boids * 10) * 255
            );

            stroke('#000000');
            strokeWeight(1);
            fill(_color)
            rect(
                cx * (width / sqrt(cell_division)), cy * (height / sqrt(cell_division)),
                width / sqrt(cell_division), height / sqrt(cell_division)
            )
        });
    }

    noStroke()
    fill('#ffffff')
    textSize(20)
    text(round(smoothed_fps), 5, 25)

    boids.forEach(b => {
        drawBoid(b, false, false, false)
    });
}