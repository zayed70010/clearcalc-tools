// Standard-normal symmetric tail: erfc(|z| / sqrt(2)) = Q(1/2, z^2/2).
// NIST DLMF 8.4.14, 8.7.3, 8.9; series for P and Lentz fraction for Q.
// Retain the logarithm so the displayed answer does not underflow near |z|=40.
export function normalTwoTailLog(z) {
  const x = z * z / 2;
  if (x === 0) return 0;
  const a = 0.5;
  const logFront = -x + a * Math.log(x) - 0.5 * Math.log(Math.PI);
  if (x < a + 1) {
    let term = 1 / a;
    let sum = term;
    for (let i = 1; i <= 200; i += 1) {
      term *= x / (a + i);
      sum += term;
      if (Math.abs(term) <= Math.abs(sum) * 1e-15) break;
    }
    return Math.log1p(-Math.exp(logFront) * sum);
  }
  const tiny = 1e-300;
  const nonzero = (v) => Math.abs(v) < tiny ? (v < 0 ? -tiny : tiny) : v;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 200; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = 1 / nonzero(an * d + b);
    c = nonzero(b + an / c);
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-15) break;
  }
  return logFront + Math.log(h);
}

export function formatLogProbability(logP, digits) {
  if (logP >= Math.log(0.0001)) return Math.exp(logP).toFixed(digits);
  if (logP === -Infinity) return 'below numeric range';
  let exponent = Math.floor(logP / Math.LN10);
  let mantissa = Math.exp(logP - exponent * Math.LN10).toFixed(digits);
  if (Number(mantissa) >= 10) {
    mantissa = (1).toFixed(digits);
    exponent += 1;
  }
  return `${mantissa}e${exponent}`;
}
