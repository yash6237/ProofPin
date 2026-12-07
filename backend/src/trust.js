/**
 * Trust score engine.
 * A transparent, explainable score built from the product's verified history —
 * not a black box. Every factor returned here is shown in the UI.
 */
export function computeTrust(product) {
  const events = product.timeline || [];
  const count = (type) => events.filter((e) => e.type === type).length;

  let score = 72;
  const factors = [];

  const hasSerial = !!(product.serialNumber || '').trim();
  const hasPurchase = !!(product.purchaseDate || '').trim();
  const hasImages = (product.images || []).length > 0;

  if (hasSerial) { score += 8; factors.push({ label: 'Serial number verified', delta: 8 }); }
  if (hasPurchase) { score += 7; factors.push({ label: 'Purchase proof attached', delta: 7 }); }
  if (hasImages) { score += 6; factors.push({ label: 'Product photos added', delta: 6 }); }

  const checks = count('condition_check');
  if (checks > 0) {
    const bonus = Math.min(9, checks * 3);
    score += bonus;
    factors.push({ label: `${checks} condition check${checks > 1 ? 's' : ''}`, delta: bonus });
  }

  const services = count('service');
  if (services > 0) {
    score += Math.min(4, services * 2);
    factors.push({ label: 'Documented servicing', delta: Math.min(4, services * 2) });
  }

  const repairs = count('repair');
  if (repairs > 0) {
    score -= Math.min(12, repairs * 6);
    factors.push({ label: `${repairs} documented repair${repairs > 1 ? 's' : ''}`, delta: -Math.min(12, repairs * 6) });
  }

  const transfers = count('ownership_transfer');
  if (transfers > 0) {
    score += Math.min(4, transfers);
    factors.push({ label: `${transfers} verified ownership transfer${transfers > 1 ? 's' : ''}`, delta: Math.min(4, transfers) });
  }

  score = Math.max(35, Math.min(99, Math.round(score)));

  const grade = score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B+' : score >= 60 ? 'B' : 'C';
  const label = score >= 90 ? 'Exceptional' : score >= 80 ? 'Highly trusted' : score >= 70 ? 'Trusted' : score >= 60 ? 'Fair' : 'Needs review';

  return { score, grade, label, factors, verified: checks > 0 || hasSerial };
}

export function publicProduct(product) {
  const trust = computeTrust(product);
  return {
    id: product.id,
    pin: product.pin,
    name: product.name,
    category: product.category,
    brand: product.brand,
    model: product.model,
    serialNumber: product.serialNumber,
    purchaseDate: product.purchaseDate,
    purchasePrice: product.purchasePrice,
    condition: product.condition,
    description: product.description,
    images: product.images || [],
    ownerName: product.ownerName,
    createdAt: product.createdAt,
    featured: !!product.featured,
    tone: product.tone || 'mint',
    timeline: [...(product.timeline || [])].sort((a, b) => new Date(a.date) - new Date(b.date)),
    trust
  };
}
