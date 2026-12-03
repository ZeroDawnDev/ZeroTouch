"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import {
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import * as THREE from "three";

/* =========================================================
   CONFIGURATION
========================================================= */

const THEME_COLOR = "#a855f7";

const CLUSTER_COUNT = 120;
const CLUSTER_MIN_DISTANCE = 1.5;

const BRIDGES_PER_CLUSTER = 8;
const PRIMARY_BRANCHES = 14;
const MAX_LEVEL = 4;

const FORK_CHANCE = 25;
const BASE_STEP = 0.55;

const CROSS_LINK_DISTANCE = 1.2;
const MAX_DEGREE = 8;

const PULSE_COUNT = 64;
const STAR_COUNT = 700;
const DUST_COUNT = 200;

const INTERACTION_RADIUS = 3.8;
const INTERACTION_STRENGTH = 0.9;

const PROPAGATION_DEPTH = 4;
const PROPAGATION_DELAY = 0.075;
const PROPAGATION_COOLDOWN = 0.28;

const NODE_DECAY = 1.8;
const EDGE_DECAY = 1.5;

/* Autonomous firing */

const RANDOM_FIRE_MIN_INTERVAL = 0.35;
const RANDOM_FIRE_MAX_INTERVAL = 1.4;

const RANDOM_FIRE_STRENGTH_MIN = 0.65;
const RANDOM_FIRE_STRENGTH_MAX = 1.0;

/* Scroll camera smoothing */

const CAMERA_SMOOTHING = 3.5;

/* Parallax strength */

const STAR_PARALLAX = 0.12;
const DUST_PARALLAX = 0.25;
const NETWORK_PARALLAX = 0.35;

/* =========================================================
   CAMERA SECTION PROFILES
========================================================= */

type CameraProfile = {
  x: number;
  y: number;
  z: number;
};

const CAMERA_PROFILES: Record<string, CameraProfile> = {
  hero: {
    x: 0,
    y: 0,
    z: 19,
  },

  about: {
    x: -0.8,
    y: 0.2,
    z: 14,
  },

  systems: {
    x: 1.2,
    y: -0.3,
    z: 10,
  },

  research: {
    x: -0.8,
    y: 0.4,
    z: 8,
  },

  projects: {
    x: 0.8,
    y: 0,
    z: 11,
  },

  activity: {
    x: 0,
    y: -0.2,
    z: 14,
  },

  tech: {
    x: -0.5,
    y: 0,
    z: 18,
  },

  contact: {
    x: 0,
    y: 0,
    z: 22,
  },
};

type CameraTarget = {
  position: THREE.Vector3;
};

/* =========================================================
   TYPES
========================================================= */

type NeuralNode = {
  position: THREE.Vector3;
  cluster: number;
  level: number;
  degree: number;
};

type NeuralEdge = {
  a: number;
  b: number;
  length: number;
};

type SignalPulse = {
  edgeIndex: number;
  progress: number;
  speed: number;
  direction: number;
};

type PropagationEvent = {
  node: number;
  from: number;
  strength: number;
  depth: number;
  due: number;
};

type PointerData = {
  x: number;
  y: number;
  active: boolean;
};

type NeuralNetworkData = {
  nodes: NeuralNode[];
  edges: NeuralEdge[];
  adjacency: number[][];
};

/* =========================================================
   HELPERS
========================================================= */

function createRandom(seed: number) {
  let value = seed >>> 0;

  return () => {
    value += 0x6d2b79f5;

    let result = value;

    result = Math.imul(
      result ^ (result >>> 15),
      result | 1
    );

    result ^= result + Math.imul(
      result ^ (result >>> 7),
      result | 61
    );

    return (
      ((result ^ (result >>> 14)) >>> 0) /
      4294967296
    );
  };
}

const randomRange = (
  min: number,
  max: number,
  random: () => number = Math.random
) => min + random() * (max - min);

/* =========================================================
   PROCEDURAL GLOW TEXTURE
========================================================= */

function createGlowTexture() {
  const size = 128;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - size / 2) / (size / 2);
      const dy = (y - size / 2) / (size / 2);

      const distance = Math.sqrt(dx * dx + dy * dy);
      const intensity = Math.max(0, 1 - distance);
      const alpha = Math.pow(intensity, 3) * 255;

      const index = (y * size + x) * 4;

      data[index] = 255;
      data[index + 1] = 255;
      data[index + 2] = 255;
      data[index + 3] = alpha;
    }
  }

  const texture = new THREE.DataTexture(
    data,
    size,
    size,
    THREE.RGBAFormat
  );

  texture.needsUpdate = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;

  return texture;
}

/* =========================================================
   NETWORK GENERATION
========================================================= */

function generateNetwork(): NeuralNetworkData {
  const random = createRandom(20261203);

  const nodes: NeuralNode[] = [];
  const edges: NeuralEdge[] = [];
  const clusterCenters: THREE.Vector3[] = [];
  const adjacency: number[][] = [];

  const addNode = (
    position: THREE.Vector3,
    cluster: number,
    level: number
  ) => {
    const index = nodes.length;

    nodes.push({
      position,
      cluster,
      level,
      degree: 0,
    });

    adjacency.push([]);

    return index;
  };

  const addEdge = (a: number, b: number) => {
    if (a === b) return;
    if (adjacency[a].includes(b)) return;

    if (
      nodes[a].degree >= MAX_DEGREE ||
      nodes[b].degree >= MAX_DEGREE
    ) {
      return;
    }

    const length = nodes[a].position.distanceTo(
      nodes[b].position
    );

    edges.push({ a, b, length });

    adjacency[a].push(b);
    adjacency[b].push(a);

    nodes[a].degree++;
    nodes[b].degree++;
  };

  /* Cluster placement */

  let attempts = 0;

  while (
    clusterCenters.length < CLUSTER_COUNT &&
    attempts < 1000
  ) {
    attempts++;

    const candidate = new THREE.Vector3(
      randomRange(-15, 15, random),
      randomRange(-9, 9, random),
      randomRange(-5, 5, random)
    );

    const valid = clusterCenters.every(
      (center) =>
        center.distanceTo(candidate) >=
        CLUSTER_MIN_DISTANCE
    );

    if (valid || clusterCenters.length === 0) {
      clusterCenters.push(candidate);
    }
  }

  /* Organic neural branches */

  clusterCenters.forEach((center, clusterIndex) => {
    const rootIndex = addNode(
      center.clone(),
      clusterIndex,
      0
    );

    const growBranch = (
      parentIndex: number,
      direction: THREE.Vector3,
      level: number
    ) => {
      if (level > MAX_LEVEL) return;

      const parent = nodes[parentIndex];

      const distance =
        BASE_STEP * randomRange(0.75, 1.3, random);

      const variation = new THREE.Vector3(
        randomRange(-0.45, 0.45, random),
        randomRange(-0.45, 0.45, random),
        randomRange(-0.4, 0.4, random)
      );

      const nextDirection = direction
        .clone()
        .add(variation)
        .normalize();

      const nextPosition = parent.position
        .clone()
        .add(nextDirection.multiplyScalar(distance));

      const nextIndex = addNode(
        nextPosition,
        clusterIndex,
        level
      );

      addEdge(parentIndex, nextIndex);

      if (level < MAX_LEVEL) {
        growBranch(
          nextIndex,
          nextDirection,
          level + 1
        );

        if (random() < FORK_CHANCE / 100) {
          const forkDirection = nextDirection
            .clone()
            .add(
              new THREE.Vector3(
                randomRange(-1, 1, random),
                randomRange(-1, 1, random),
                randomRange(-0.8, 0.8, random)
              )
            )
            .normalize();

          growBranch(
            nextIndex,
            forkDirection,
            level + 1
          );
        }
      }
    };

    for (let i = 0; i < PRIMARY_BRANCHES; i++) {
      const angle =
        (i / PRIMARY_BRANCHES) * Math.PI * 2 +
        randomRange(-0.25, 0.25, random);

      const direction = new THREE.Vector3(
        Math.cos(angle),
        Math.sin(angle),
        randomRange(-0.5, 0.5, random)
      ).normalize();

      growBranch(rootIndex, direction, 1);
    }
  });

  /* Inter-cluster bridges */

  clusterCenters.forEach((center, clusterIndex) => {
    const otherClusters = clusterCenters
      .map((other, index) => ({
        index,
        distance: center.distanceTo(other),
      }))
      .filter((item) => item.index !== clusterIndex)
      .sort((a, b) => a.distance - b.distance);

    for (
      let i = 0;
      i < Math.min(
        BRIDGES_PER_CLUSTER,
        otherClusters.length
      );
      i++
    ) {
      const targetCluster = otherClusters[i].index;

      const sourceCandidates = nodes
        .map((node, index) => ({ node, index }))
        .filter(
          (item) =>
            item.node.cluster === clusterIndex &&
            item.node.degree < MAX_DEGREE
        );

      const targetCandidates = nodes
        .map((node, index) => ({ node, index }))
        .filter(
          (item) =>
            item.node.cluster === targetCluster &&
            item.node.degree < MAX_DEGREE
        );

      if (
        !sourceCandidates.length ||
        !targetCandidates.length
      ) {
        continue;
      }

      const source =
        sourceCandidates[
          Math.floor(random() * sourceCandidates.length)
        ];

      const target =
        targetCandidates[
          Math.floor(random() * targetCandidates.length)
        ];

      addEdge(source.index, target.index);
    }
  });

  /* Cross-link nearby branches */

  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].degree >= MAX_DEGREE) continue;

    for (let j = i + 1; j < nodes.length; j++) {
      if (nodes[j].degree >= MAX_DEGREE) continue;
      if (nodes[i].cluster !== nodes[j].cluster) continue;
      if (adjacency[i].includes(j)) continue;

      const distance = nodes[i].position.distanceTo(
        nodes[j].position
      );

      if (
        distance < CROSS_LINK_DISTANCE &&
        random() < 0.35
      ) {
        addEdge(i, j);
      }
    }
  }

  return {
    nodes,
    edges,
    adjacency,
  };
}

/* =========================================================
   NEURAL NETWORK
========================================================= */

function NeuralNetwork({
  pointer,
  reducedMotion,
  glowTexture,
}: {
  pointer: React.MutableRefObject<PointerData>;
  reducedMotion: boolean;
  glowTexture: THREE.Texture;
}) {
  const groupRef = useRef<THREE.Group>(null);

  const network = useMemo(
    () => generateNetwork(),
    []
  );

  const nodeCount = network.nodes.length;
  const edgeCount = network.edges.length;

  const themeColor = useMemo(
    () => new THREE.Color(THEME_COLOR),
    []
  );

  /* Node geometry */

  const nodeGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();

    const positions = new Float32Array(nodeCount * 3);
    const colors = new Float32Array(nodeCount * 3);

    network.nodes.forEach((node, index) => {
      positions[index * 3] = node.position.x;
      positions[index * 3 + 1] = node.position.y;
      positions[index * 3 + 2] = node.position.z;

      colors[index * 3] = 0.12;
      colors[index * 3 + 1] = 0.07;
      colors[index * 3 + 2] = 0.2;
    });

    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(positions, 3)
    );

    geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(colors, 3)
    );

    return geometry;
  }, [network, nodeCount]);

  /* Edge geometry */

  const edgeGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();

    const positions = new Float32Array(edgeCount * 6);
    const colors = new Float32Array(edgeCount * 6);

    network.edges.forEach((edge, index) => {
      const a = network.nodes[edge.a].position;
      const b = network.nodes[edge.b].position;

      const offset = index * 6;

      positions[offset] = a.x;
      positions[offset + 1] = a.y;
      positions[offset + 2] = a.z;

      positions[offset + 3] = b.x;
      positions[offset + 4] = b.y;
      positions[offset + 5] = b.z;

      for (let j = 0; j < 6; j++) {
        colors[offset + j] = 0.12;
      }
    });

    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(positions, 3)
    );

    geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(colors, 3)
    );

    return geometry;
  }, [network, edgeCount]);

  /* Pulse geometry */

  const pulseGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();

    const positions = new Float32Array(PULSE_COUNT * 3);

    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(positions, 3)
    );

    return geometry;
  }, []);

  /* Simulation state */

  const nodeActivationRef = useRef<Float32Array>(
    new Float32Array(0)
  );

  const edgeActivationRef = useRef<Float32Array>(
    new Float32Array(0)
  );

  const propagationEventsRef = useRef<PropagationEvent[]>([]);
  const pulseDataRef = useRef<SignalPulse[]>([]);

  const edgeLookup = useMemo(() => {
    const lookup = new Map<string, number>();

    network.edges.forEach((edge, index) => {
      lookup.set(
        `${Math.min(edge.a, edge.b)}-${Math.max(
          edge.a,
          edge.b
        )}`,
        index
      );
    });

    return lookup;
  }, [network]);

  /* Initialize simulation */

  useEffect(() => {
    nodeActivationRef.current = new Float32Array(nodeCount);
    edgeActivationRef.current = new Float32Array(edgeCount);

    pulseDataRef.current = Array.from(
      { length: PULSE_COUNT },
      () => ({
        edgeIndex: Math.floor(Math.random() * edgeCount),
        progress: Math.random(),
        speed: randomRange(0.12, 0.28),
        direction: Math.random() > 0.5 ? 1 : -1,
      })
    );

    const pulseAttribute = pulseGeometry.getAttribute(
      "position"
    ) as THREE.BufferAttribute;

    (pulseAttribute.array as Float32Array).fill(0);
    pulseAttribute.needsUpdate = true;

    propagationEventsRef.current = [];
  }, [nodeCount, edgeCount, pulseGeometry]);

  /* Interaction helpers */

  const interaction = useMemo(
    () => ({
      raycaster: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
      plane: new THREE.Plane(),
      normal: new THREE.Vector3(),
      origin: new THREE.Vector3(),
      point: new THREE.Vector3(),
      localPoint: new THREE.Vector3(),
      midpoint: new THREE.Vector3(),
    }),
    []
  );

  const activationColor = useMemo(
    () => new THREE.Color(),
    []
  );

  const previousSeed = useRef(-1);
  const nextSeedTime = useRef(0);
  const nextRandomFire = useRef(0);
  const elapsedTime = useRef(0);

  /* Propagation system */

  const triggerPropagation = (
    startNode: number,
    currentTime: number,
    initialStrength = 1
  ) => {
    const visited = new Set<number>([startNode]);

    const events = propagationEventsRef.current;

    events.push({
      node: startNode,
      from: -1,
      strength: initialStrength,
      depth: 0,
      due: currentTime,
    });

    const queue = [
      {
        node: startNode,
        from: -1,
        depth: 0,
        strength: initialStrength,
      },
    ];

    let queueIndex = 0;

    while (queueIndex < queue.length) {
      const current = queue[queueIndex++];

      if (current.depth >= PROPAGATION_DEPTH) {
        continue;
      }

      const neighbors = network.adjacency[current.node];

      for (const neighbor of neighbors) {
        if (neighbor === current.from) continue;
        if (visited.has(neighbor)) continue;

        visited.add(neighbor);

        const nextStrength = current.strength * 0.76;

        const delay =
          PROPAGATION_DELAY *
          (current.depth + 1) *
          randomRange(0.8, 1.2);

        events.push({
          node: neighbor,
          from: current.node,
          strength: nextStrength,
          depth: current.depth + 1,
          due: currentTime + delay,
        });

        queue.push({
          node: neighbor,
          from: current.node,
          depth: current.depth + 1,
          strength: nextStrength,
        });
      }
    }
  };

  /* Animation loop */

  useFrame((state, delta) => {
    const group = groupRef.current;

    if (!group || !nodeGeometry || !edgeGeometry) {
      return;
    }

    const dt = Math.min(delta, 0.05);

    elapsedTime.current += dt;

    const time = elapsedTime.current;

    const nodeActivation = nodeActivationRef.current;
    const edgeActivation = edgeActivationRef.current;

    const propagationEvents = propagationEventsRef.current;

    /* Network rotation and parallax */

    if (!reducedMotion) {
      group.rotation.y = Math.sin(time * 0.08) * 0.08;
      group.rotation.x = Math.sin(time * 0.06) * 0.035;

      group.position.x =
        state.camera.position.x * NETWORK_PARALLAX;

      group.position.y =
        state.camera.position.y * NETWORK_PARALLAX;
    } else {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
    }

    /* Autonomous random neural firing */

    if (time >= nextRandomFire.current && nodeCount > 0) {
      const randomNode = Math.floor(
        Math.random() * nodeCount
      );

      const strength = randomRange(
        RANDOM_FIRE_STRENGTH_MIN,
        RANDOM_FIRE_STRENGTH_MAX
      );

      triggerPropagation(randomNode, time, strength);

      nextRandomFire.current =
        time +
        randomRange(
          RANDOM_FIRE_MIN_INTERVAL,
          RANDOM_FIRE_MAX_INTERVAL
        );
    }

    /* Cursor interaction */

    const cursorActive = pointer.current.active;

    if (cursorActive) {
      group.updateWorldMatrix(true, false);

      interaction.ndc.set(
        pointer.current.x,
        pointer.current.y
      );

      interaction.raycaster.setFromCamera(
        interaction.ndc,
        state.camera
      );

      group.getWorldPosition(interaction.origin);

      interaction.normal
        .set(0, 0, 1)
        .transformDirection(group.matrixWorld);

      interaction.plane.setFromNormalAndCoplanarPoint(
        interaction.normal,
        interaction.origin
      );

      const hit = interaction.raycaster.ray.intersectPlane(
        interaction.plane,
        interaction.point
      );

      if (hit) {
        interaction.localPoint.copy(hit);

        group.worldToLocal(interaction.localPoint);

        let nearestNode = -1;
        let nearestDistance = Infinity;

        for (let i = 0; i < nodeCount; i++) {
          const distance = network.nodes[i].position.distanceTo(
            interaction.localPoint
          );

          if (distance < nearestDistance) {
            nearestDistance = distance;
            nearestNode = i;
          }
        }

        if (
          nearestNode !== -1 &&
          nearestDistance < INTERACTION_RADIUS &&
          time >= nextSeedTime.current &&
          nearestNode !== previousSeed.current
        ) {
          triggerPropagation(nearestNode, time);

          previousSeed.current = nearestNode;

          nextSeedTime.current =
            time + PROPAGATION_COOLDOWN;
        }

        if (nearestDistance >= INTERACTION_RADIUS) {
          previousSeed.current = -1;
        }
      }
    } else {
      previousSeed.current = -1;
    }

    /* Process propagation events */

    const remainingEvents: PropagationEvent[] = [];

    for (const event of propagationEvents) {
      if (event.due <= time) {
        nodeActivation[event.node] = Math.max(
          nodeActivation[event.node],
          event.strength
        );

        if (event.from !== -1) {
          const key = `${Math.min(
            event.node,
            event.from
          )}-${Math.max(event.node, event.from)}`;

          const edgeIndex = edgeLookup.get(key);

          if (edgeIndex !== undefined) {
            edgeActivation[edgeIndex] = Math.max(
              edgeActivation[edgeIndex],
              event.strength
            );
          }
        }
      } else {
        remainingEvents.push(event);
      }
    }

    propagationEventsRef.current = remainingEvents;

    /* Natural activation decay */

    for (let i = 0; i < nodeCount; i++) {
      nodeActivation[i] = Math.max(
        0,
        nodeActivation[i] - dt * NODE_DECAY
      );
    }

    for (let i = 0; i < edgeCount; i++) {
      edgeActivation[i] = Math.max(
        0,
        edgeActivation[i] - dt * EDGE_DECAY
      );
    }

    /* Update node colors */

    const nodeColors = nodeGeometry.getAttribute(
      "color"
    ) as THREE.BufferAttribute;

    for (let i = 0; i < nodeCount; i++) {
      const node = network.nodes[i];

      const distance = cursorActive
        ? node.position.distanceTo(interaction.localPoint)
        : Infinity;

      const proximity = Math.max(
        0,
        1 - distance / INTERACTION_RADIUS
      );

      const activation = Math.max(
        nodeActivation[i],
        proximity * INTERACTION_STRENGTH
      );

      const baseBrightness =
        node.level === 0 ? 0.28 : 0.13;

      activationColor
        .copy(themeColor)
        .multiplyScalar(baseBrightness + activation * 2.1);

      nodeColors.setXYZ(
        i,
        activationColor.r,
        activationColor.g,
        activationColor.b
      );
    }

    nodeColors.needsUpdate = true;

    /* Update edge colors */

    const edgeColors = edgeGeometry.getAttribute(
      "color"
    ) as THREE.BufferAttribute;

    for (let i = 0; i < edgeCount; i++) {
      const edge = network.edges[i];

      const a = network.nodes[edge.a].position;
      const b = network.nodes[edge.b].position;

      let proximity = 0;

      if (cursorActive) {
        interaction.midpoint
          .copy(a)
          .add(b)
          .multiplyScalar(0.5);

        const distance = interaction.midpoint.distanceTo(
          interaction.localPoint
        );

        proximity = Math.max(
          0,
          1 - distance / INTERACTION_RADIUS
        );
      }

      const activation = Math.max(
        edgeActivation[i],
        nodeActivation[edge.a] * 0.65,
        nodeActivation[edge.b] * 0.65,
        proximity * 0.35
      );

      const brightness = 0.07 + activation * 1.3;

      activationColor
        .copy(themeColor)
        .multiplyScalar(brightness);

      edgeColors.setXYZ(
        i * 2,
        activationColor.r,
        activationColor.g,
        activationColor.b
      );

      edgeColors.setXYZ(
        i * 2 + 1,
        activationColor.r,
        activationColor.g,
        activationColor.b
      );
    }

    edgeColors.needsUpdate = true;

    /* Moving energy pulses */

    if (!reducedMotion) {
      const pulseData = pulseDataRef.current;

      const pulseAttribute = pulseGeometry.getAttribute(
        "position"
      ) as THREE.BufferAttribute;

      const pulsePositions =
        pulseAttribute.array as Float32Array;

      for (let i = 0; i < pulseData.length; i++) {
        const pulse = pulseData[i];

        pulse.progress +=
          dt * pulse.speed * pulse.direction;

        if (pulse.progress >= 1 || pulse.progress <= 0) {
          pulse.edgeIndex = Math.floor(
            Math.random() * edgeCount
          );

          pulse.progress =
            pulse.direction === 1 ? 0 : 1;

          pulse.direction =
            Math.random() > 0.5 ? 1 : -1;
        }

        const edge = network.edges[pulse.edgeIndex];

        if (!edge) continue;

        const a = network.nodes[edge.a].position;
        const b = network.nodes[edge.b].position;

        const position = a.clone().lerp(
          b,
          pulse.progress
        );

        pulsePositions[i * 3] = position.x;
        pulsePositions[i * 3 + 1] = position.y;
        pulsePositions[i * 3 + 2] = position.z;
      }

      pulseAttribute.needsUpdate = true;
    }
  });

  /* Cleanup */

  useEffect(() => {
    return () => {
      nodeGeometry.dispose();
      edgeGeometry.dispose();
      pulseGeometry.dispose();
    };
  }, [nodeGeometry, edgeGeometry, pulseGeometry]);

  return (
    <group ref={groupRef}>
      <lineSegments geometry={edgeGeometry}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={0.58}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </lineSegments>

      <points geometry={nodeGeometry}>
        <pointsMaterial
          size={0.065}
          map={glowTexture}
          vertexColors
          transparent
          opacity={0.95}
          depthWrite={false}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </points>

      <points geometry={pulseGeometry}>
        <pointsMaterial
          size={0.12}
          map={glowTexture}
          color={THEME_COLOR}
          transparent
          opacity={0.95}
          depthWrite={false}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </points>
    </group>
  );
}

/* =========================================================
   STARFIELD
========================================================= */

function Starfield({
  reducedMotion,
  glowTexture,
}: {
  reducedMotion: boolean;
  glowTexture: THREE.Texture;
}) {
  const ref = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const random = createRandom(12001);

    const positions = new Float32Array(STAR_COUNT * 3);
    const colors = new Float32Array(STAR_COUNT * 3);

    const violet = new THREE.Color("#b45cff");
    const lavender = new THREE.Color("#e2b8ff");
    const deepViolet = new THREE.Color("#8b2be2");

    const color = new THREE.Color();

    for (let i = 0; i < STAR_COUNT; i++) {
      positions[i * 3] = randomRange(-35, 35, random);
      positions[i * 3 + 1] = randomRange(-22, 22, random);
      positions[i * 3 + 2] = randomRange(-22, 12, random);

      const brightness = randomRange(0.55, 1.0, random);
      const tint = random();

      if (tint < 0.65) {
        color.copy(violet);
      } else if (tint < 0.9) {
        color.copy(lavender);
      } else {
        color.copy(deepViolet);
      }

      color.multiplyScalar(brightness);

      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    const result = new THREE.BufferGeometry();

    result.setAttribute(
      "position",
      new THREE.BufferAttribute(positions, 3)
    );

    result.setAttribute(
      "color",
      new THREE.BufferAttribute(colors, 3)
    );

    return result;
  }, []);

  useFrame((state, delta) => {
    if (!ref.current) return;

    if (!reducedMotion) {
      ref.current.rotation.y += delta * 0.003;

      ref.current.position.x =
        state.camera.position.x * STAR_PARALLAX;

      ref.current.position.y =
        state.camera.position.y * STAR_PARALLAX;
    } else {
      ref.current.position.set(0, 0, 0);
    }
  });

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial
        size={0.055}
        map={glowTexture}
        vertexColors
        transparent
        opacity={0.8}
        depthWrite={false}
        sizeAttenuation
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

/* =========================================================
   ATMOSPHERIC DUST
========================================================= */

function AtmosphericDust({
  reducedMotion,
  glowTexture,
}: {
  reducedMotion: boolean;
  glowTexture: THREE.Texture;
}) {
  const ref = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const random = createRandom(12002);

    const positions = new Float32Array(DUST_COUNT * 3);

    for (let i = 0; i < DUST_COUNT; i++) {
      positions[i * 3] = randomRange(-20, 20, random);
      positions[i * 3 + 1] = randomRange(-12, 12, random);
      positions[i * 3 + 2] = randomRange(-10, 5, random);
    }

    const result = new THREE.BufferGeometry();

    result.setAttribute(
      "position",
      new THREE.BufferAttribute(positions, 3)
    );

    return result;
  }, []);

  useFrame((state, delta) => {
    if (!ref.current) return;

    if (!reducedMotion) {
      ref.current.rotation.z += delta * 0.004;

      ref.current.position.y += delta * 0.008;

      if (ref.current.position.y > 1) {
        ref.current.position.y = -1;
      }

      ref.current.position.x =
        state.camera.position.x * DUST_PARALLAX;

      ref.current.position.z =
        state.camera.position.y * 0.15;
    } else {
      ref.current.position.set(0, 0, 0);
      ref.current.rotation.set(0, 0, 0);
    }
  });

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial
        size={0.055}
        map={glowTexture}
        color="#c084fc"
        transparent
        opacity={0.4}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

/* =========================================================
   SCROLL CAMERA CONTROLLER
========================================================= */

function ScrollCameraController({
  reducedMotion,
}: {
  reducedMotion: boolean;
}) {
  const cameraTarget = useRef<CameraTarget>({
    position: new THREE.Vector3(0, 0, 19),
  });

  const lookAtTarget = useMemo(
    () => new THREE.Vector3(0, 0, 0),
    []
  );

  useEffect(() => {
    const updateCameraTarget = () => {
      const sections = Array.from(
        document.querySelectorAll<HTMLElement>(
          "[data-neural-section]"
        )
      );

      if (!sections.length) return;

      const sectionPositions = sections
        .map((section) => {
          const name = section.dataset.neuralSection;

          const profile = name
            ? CAMERA_PROFILES[name]
            : undefined;

          if (!profile) return null;

          const rect = section.getBoundingClientRect();

          const center =
            rect.top +
            window.scrollY +
            rect.height / 2;

          return {
            center,
            profile,
          };
        })
        .filter(
          (
            item
          ): item is {
            center: number;
            profile: CameraProfile;
          } => item !== null
        )
        .sort((a, b) => a.center - b.center);

      if (!sectionPositions.length) return;

      const viewportCenter =
        window.scrollY + window.innerHeight / 2;

      /* Before the first section */

      if (
        viewportCenter <= sectionPositions[0].center
      ) {
        const first = sectionPositions[0].profile;

        cameraTarget.current.position.set(
          first.x,
          first.y,
          first.z
        );

        return;
      }

      /* After the last section */

      const last =
        sectionPositions[sectionPositions.length - 1];

      if (viewportCenter >= last.center) {
        cameraTarget.current.position.set(
          last.profile.x,
          last.profile.y,
          last.profile.z
        );

        return;
      }

      /* Find surrounding sections */

      for (
        let i = 0;
        i < sectionPositions.length - 1;
        i++
      ) {
        const current = sectionPositions[i];
        const next = sectionPositions[i + 1];

        if (
          viewportCenter >= current.center &&
          viewportCenter <= next.center
        ) {
          const distance =
            next.center - current.center;

          const progress =
            distance > 0
              ? (viewportCenter - current.center) /
                distance
              : 0;

          const smoothProgress =
            progress *
            progress *
            (3 - 2 * progress);

          cameraTarget.current.position.set(
            THREE.MathUtils.lerp(
              current.profile.x,
              next.profile.x,
              smoothProgress
            ),
            THREE.MathUtils.lerp(
              current.profile.y,
              next.profile.y,
              smoothProgress
            ),
            THREE.MathUtils.lerp(
              current.profile.z,
              next.profile.z,
              smoothProgress
            )
          );

          break;
        }
      }
    };

    updateCameraTarget();

    window.addEventListener(
      "scroll",
      updateCameraTarget,
      { passive: true }
    );

    window.addEventListener(
      "resize",
      updateCameraTarget
    );

    return () => {
      window.removeEventListener(
        "scroll",
        updateCameraTarget
      );

      window.removeEventListener(
        "resize",
        updateCameraTarget
      );
    };
  }, []);

  useFrame((state, delta) => {
    const camera = state.camera;
    const target = cameraTarget.current.position;

    if (reducedMotion) {
      camera.position.copy(target);
    } else {
      const smoothing =
        1 -
        Math.exp(
          -CAMERA_SMOOTHING * Math.min(delta, 0.05)
        );

      camera.position.lerp(target, smoothing);
    }

    camera.lookAt(lookAtTarget);
  });

  return null;
}

/* =========================================================
   SCENE
========================================================= */

function Scene({
  pointer,
  reducedMotion,
}: {
  pointer: React.MutableRefObject<PointerData>;
  reducedMotion: boolean;
}) {
  const glowTexture = useMemo(
    () => createGlowTexture(),
    []
  );

  useEffect(() => {
    return () => {
      glowTexture.dispose();
    };
  }, [glowTexture]);

  return (
    <>
      <ambientLight intensity={0.15} />

      <ScrollCameraController
        reducedMotion={reducedMotion}
      />

      <Starfield
        reducedMotion={reducedMotion}
        glowTexture={glowTexture}
      />

      <AtmosphericDust
        reducedMotion={reducedMotion}
        glowTexture={glowTexture}
      />

      <NeuralNetwork
        pointer={pointer}
        reducedMotion={reducedMotion}
        glowTexture={glowTexture}
      />
    </>
  );
}

/* =========================================================
   REDUCED MOTION SUBSCRIPTION
========================================================= */

function subscribeToReducedMotion(
  callback: () => void
) {
  const mediaQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  mediaQuery.addEventListener("change", callback);

  return () => {
    mediaQuery.removeEventListener(
      "change",
      callback
    );
  };
}

function getReducedMotionSnapshot() {
  return window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

/* =========================================================
   MAIN COMPONENT
========================================================= */

export default function NeuralUniverse() {
  const pointer = useRef<PointerData>({
    x: 0,
    y: 0,
    active: false,
  });

  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  useEffect(() => {
    const handlePointerMove = (
      event: PointerEvent
    ) => {
      pointer.current.x =
        (event.clientX / window.innerWidth) * 2 - 1;

      pointer.current.y =
        -(event.clientY / window.innerHeight) * 2 + 1;

      pointer.current.active = true;
    };

    const handlePointerLeave = () => {
      pointer.current.active = false;
    };

    window.addEventListener(
      "pointermove",
      handlePointerMove
    );

    document.addEventListener(
      "mouseleave",
      handlePointerLeave
    );

    return () => {
      window.removeEventListener(
        "pointermove",
        handlePointerMove
      );

      document.removeEventListener(
        "mouseleave",
        handlePointerLeave
      );
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 45%, rgba(88,28,135,0.16) 0%, rgba(0,0,0,0) 55%), #030206",
        }}
      />

      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 15% 25%, rgba(168,85,247,0.12), transparent 45%), radial-gradient(ellipse at 85% 75%, rgba(192,38,211,0.09), transparent 45%)",
        }}
      />

      <Canvas
        camera={{
          position: [0, 0, 19],
          fov: 55,
          near: 0.1,
          far: 100,
        }}
        dpr={[1, 1.6]}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        }}
      >
        <Scene
          pointer={pointer}
          reducedMotion={reducedMotion}
        />
      </Canvas>

      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,0.45) 100%)",
        }}
      />
    </div>
  );
}