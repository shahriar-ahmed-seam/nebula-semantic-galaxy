/**
 * Custom GLSL Shaders for Nebula Particles
 * Creates glowing star-like particles optimized for Intel integrated GPUs.
 * Uses additive blending for the sci-fi glow effect without post-processing bloom.
 */

export const particleVertexShader = /* glsl */ `
  // Attributes from InstancedBufferGeometry
  attribute vec3 instancePosition;
  attribute vec3 instanceColor;
  attribute float instanceSize;
  attribute float instanceSelected;

  // Varyings passed to fragment shader
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSelected;
  varying float vDistance;

  uniform float uTime;
  uniform float uHoverIndex;
  uniform vec3 uSearchTarget;
  uniform float uSearchActive;

  void main() {
    vColor = instanceColor;
    vSelected = instanceSelected;

    // World position = geometry vertex + instance offset
    vec3 worldPos = position * instanceSize + instancePosition;

    // Subtle floating animation
    float drift = sin(uTime * 0.5 + instancePosition.x * 0.1) * 0.15
                + cos(uTime * 0.3 + instancePosition.z * 0.1) * 0.15;
    worldPos.y += drift;

    // Distance from camera for LOD
    vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
    vDistance = -mvPosition.z;

    // Alpha falloff with distance
    vAlpha = smoothstep(200.0, 20.0, vDistance) * 0.9 + 0.1;

    // Search pulse effect
    if (uSearchActive > 0.5) {
      float distToTarget = length(instancePosition - uSearchTarget);
      float pulse = sin(uTime * 3.0 - distToTarget * 0.3) * 0.5 + 0.5;
      if (distToTarget < 15.0) {
        vAlpha = mix(vAlpha, 1.0, pulse * 0.5);
      }
    }

    // Selected glow
    if (vSelected > 0.5) {
      vAlpha = 1.0;
    }

    gl_Position = projectionMatrix * mvPosition;

    // Size attenuation
    float sizeScale = instanceSize * (300.0 / vDistance);
    sizeScale = clamp(sizeScale, 1.0, 30.0);
    gl_PointSize = sizeScale;
  }
`

export const particleFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSelected;
  varying float vDistance;

  uniform float uTime;

  void main() {
    // Circular point with soft glow
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);

    // Discard outside circle
    if (dist > 0.5) discard;

    // Core brightness
    float core = 1.0 - smoothstep(0.0, 0.15, dist);

    // Glow halo
    float glow = 1.0 - smoothstep(0.0, 0.5, dist);
    glow = pow(glow, 2.0);

    // Combine
    float brightness = core * 0.8 + glow * 0.6;

    // Selected particles pulse
    if (vSelected > 0.5) {
      float pulse = sin(uTime * 4.0) * 0.3 + 0.7;
      brightness *= pulse + 0.5;
    }

    vec3 finalColor = vColor * brightness;

    // Add slight white core
    finalColor += vec3(1.0) * core * 0.3;

    gl_FragColor = vec4(finalColor, vAlpha * brightness);
  }
`

// Connection line shaders
export const lineVertexShader = /* glsl */ `
  attribute vec3 instanceColorStart;
  attribute vec3 instanceColorEnd;
  attribute float lineAlpha;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Interpolate color based on position in line (0 = start, 1 = end)
    // We use the position.x as our lerp factor for segment-based lines
    vColor = mix(instanceColorStart, instanceColorEnd, 0.5);
    vAlpha = lineAlpha;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`

export const lineFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    gl_FragColor = vec4(vColor, vAlpha * 0.15);
  }
`

// Background nebula shader for the skybox
export const nebulaVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPosition;

  void main() {
    vUv = uv;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export const nebulaFragmentShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vPosition;

  // Simplex-like noise
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));

    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 uv = vUv;

    // Animated nebula clouds
    float t = uTime * 0.02;
    float n1 = fbm(uv * 3.0 + t);
    float n2 = fbm(uv * 5.0 - t * 0.5);
    float n3 = fbm(uv * 8.0 + vec2(t * 0.3, -t * 0.2));

    // Color palette
    vec3 color1 = vec3(0.1, 0.05, 0.2);   // Deep purple
    vec3 color2 = vec3(0.05, 0.1, 0.3);    // Deep blue
    vec3 color3 = vec3(0.2, 0.05, 0.1);    // Deep red

    vec3 nebula = mix(color1, color2, n1);
    nebula = mix(nebula, color3, n2 * 0.3);

    // Add subtle brightness variation
    float brightness = n3 * 0.15;
    nebula += brightness;

    // Very subtle, like a distant galaxy
    float alpha = smoothstep(0.3, 0.7, n1) * 0.08;

    gl_FragColor = vec4(nebula, alpha);
  }
`
