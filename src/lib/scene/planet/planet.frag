precision highp sampler3D;
uniform sampler3D lattice;
uniform vec3 sun, origin, air, offset;
uniform float seconds, radius, tilt;
uniform int kind;
varying vec3 ray;

mat2 turn(float a) {
  return mat2(cos(a), sin(a), -sin(a), cos(a));
}

float noiseAt(vec3 p) {
  return texture(lattice, (p + offset) / 64.).r - .5;
}

float terrain(vec3 p) {
  float sum = 0., weight = 1.;
  for (int i = 0; i < 8; i++) {
    sum += weight * noiseAt(p);
    p = p.yzx * 2.07 + 3.4;
    weight *= .58;
  }
  return sum;
}

vec3 warp(vec3 p) {
  return vec3(noiseAt(p), noiseAt(p + 8.), noiseAt(p - 13.));
}

vec3 terran(vec3 p, float glint) {
  float h = terrain(p * 5. + warp(p * 7.));
  vec3 land = mix(vec3(.052,.115,.063), vec3(.38,.26,.13), smoothstep(.04,.49,h));
  land = mix(land, vec3(.84), smoothstep(.45,.63,h + .24 * abs(p.y)));
  vec3 sea = mix(vec3(.008,.045,.13), vec3(.02,.31,.36), smoothstep(-.17,.015,h));
  vec3 base = mix(sea + glint * vec3(1.,.84,.65), land, smoothstep(.01,.035,h));

  p.xz = turn(seconds * .003) * p.xz;
  vec3 q = p * vec3(8.,13.,8.);
  q += warp(q * .41) * 2. + warp(q * 2.) * .25;
  float clouds = terrain(q);
  float cover = smoothstep(-.07,.39,clouds);
  return mix(base * (1. - .48 * smoothstep(.0,.16, clouds)), vec3(.65 + clouds * .6), cover);
}

vec3 giant(vec3 p) {
  // Stretch the vortex along a parallel, winding the surrounding jets into it.
  vec3 eye = normalize(vec3(.44, .83, .34));
  eye.xy = turn(tilt - 1.05) * eye.xy;
  vec3 delta = p - eye;
  vec2 local = vec2(dot(delta, normalize(vec3(eye.z,0.,-eye.x))), delta.y * 2.45);
  float d = length(local) + .016 * terrain(p * 64.);
  float vortex = (1. - smoothstep(.012,.215,d)) * smoothstep(.45,.7,dot(p,eye));
  float lat = p.y + .408 * ((turn(vortex * 5.) * local).y - local.y);
  float eddy = terrain(p * 18. + warp(p * 9.) + seconds * .009);
  lat += .016 * eddy + .004 * terrain(p * 90.);
  float jet = terrain(vec3(lat * 35., offset.y, seconds * .012));
  vec3 bands = mix(vec3(.16,.065,.034), vec3(.91,.72,.47), smoothstep(-.32,.19,jet));
  bands = mix(bands, vec3(.27,.36,.41), smoothstep(.25,.42,jet));
  bands = mix(bands, vec3(.66,.17,.06), smoothstep(.66,.88,vortex));
  return bands * (1. + .3 * eddy + .12 * sin(lat * 720.));
}

void main() {
  // Closest approach of this camera ray to the centre, in planet radii.
  vec3 view = -normalize(ray);
  vec3 c = (cameraPosition - origin) / radius;
  vec3 foot = c - view * dot(view,c);
  float gap = length(foot) - 1.;
  vec3 n = normalize(foot + view * sqrt(max(0., 1. - dot(foot,foot))));
  float light = dot(n, sun);
  float day = smoothstep(-.14,.32,light);
  float rim = max(dot(normalize(foot),sun),0.);
  vec3 haze = air * rim * (1.65 * exp(-abs(gap)*260.) + .18 * exp(-abs(gap)*62.));
  vec3 color = haze;
  float alpha = 1.;
  if (gap > 0.) {
    alpha = exp(-gap * 95.);
  } else {
    vec3 p = n;
    p.xy = turn(kind == 1 ? tilt - 1.05 : tilt) * p.xy;
    p.xz = turn(seconds * .004) * p.xz;
    vec3 albedo;
    vec3 emission = vec3(0.);
    float glint = pow(max(0.,dot(n, normalize(view + sun))), 110.);
    if (kind == 0) {
      albedo = terran(p, glint);
    } else if (kind == 1) {
      albedo = giant(p);
    } else {
      vec3 q = p * 6. + warp(p * 5.) * .85;
      float h = terrain(q);
      float grain = terrain(q * 16.);
      float seam = abs(h + grain * .08);
      float relief = clamp(1. + 2.2 * (dFdx(grain) - dFdy(grain)), .46, 1.54);
      if (kind == 2) {
        float heat = smoothstep(-.09,.25,terrain(p * 4. + 7.));
        float flow = heat * exp(-seam * 94.);
        emission = vec3(2.8,.36,.018) * flow + vec3(.28,.019,.003) * heat * exp(-seam*18.);
        albedo = vec3(.063,.052,.05) * relief * (1. + grain);
      } else {
        albedo = mix(vec3(.025,.16,.24),vec3(.82,.94,1.),smoothstep(.0,.24,seam));
        albedo *= mix(1., relief, .48) * (.8 + .35 * grain);
        albedo += glint * .32;
      }
    }
    float diffuse = pow(max(0.,light + .09), .72);
    color += albedo * (.003 + diffuse * 1.45) + emission;
    color += air * day * (.014 + .17 * pow(1. - max(0.,dot(n,view)),3.));
  }
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
