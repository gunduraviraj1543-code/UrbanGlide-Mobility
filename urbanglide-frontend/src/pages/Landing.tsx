import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Navbar from '@/components/layout/Navbar';
import { subscriptionService } from '@/services/subscription.service';
import { useAuth } from '@/context/useAuth';
import type { SubscriptionPlan } from '@/types';
import { formatCurrency } from '@/utils/format';
import {
  FiMapPin, FiZap, FiShield, FiStar, FiCreditCard,
  FiUsers, FiArrowRight, FiCheck
} from 'react-icons/fi';

// Hero city SVG illustration
const CitySVG = () => (
  <svg viewBox="0 0 600 300" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
    {/* Sky gradient */}
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#050b18" />
        <stop offset="100%" stopColor="#0d1a3a" />
      </linearGradient>
      <filter id="glow">
        <feGaussianBlur stdDeviation="3" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>
    
    {/* Background buildings */}
    <rect x="0" y="0" width="600" height="300" fill="url(#sky)" />
    
    {/* Far buildings */}
    <rect x="20" y="180" width="30" height="120" fill="#0d1526" />
    <rect x="60" y="150" width="40" height="150" fill="#111d35" />
    <rect x="110" y="170" width="25" height="130" fill="#0d1526" />
    <rect x="145" y="140" width="50" height="160" fill="#111d35" />
    <rect x="210" y="160" width="35" height="140" fill="#0d1526" />
    <rect x="500" y="160" width="40" height="140" fill="#111d35" />
    <rect x="550" y="170" width="30" height="130" fill="#0d1526" />
    
    {/* Windows - far buildings */}
    {[[70,160],[75,160],[70,175],[75,175],[70,190],[75,190],[70,205],[75,205]].map(([x,y],i) => (
      <rect key={i} x={x} y={y} width="5" height="4" fill="#00d4ff" opacity="0.4" />
    ))}
    {[[155,150],[165,150],[155,165],[165,165],[155,180],[165,180],[155,195],[165,195]].map(([x,y],i) => (
      <rect key={`b${i}`} x={x} y={y} width="5" height="4" fill="#7c3aed" opacity="0.4" />
    ))}
    
    {/* Road */}
    <rect x="0" y="250" width="600" height="50" fill="#0a0f1a" />
    <rect x="0" y="248" width="600" height="4" fill="#1e2d4a" />
    
    {/* Road markings */}
    {[0,80,160,240,320,400,480].map((x, i) => (
      <rect key={i} x={x} y="273" width="50" height="3" fill="#1e3a6a" opacity="0.8" />
    ))}
    
    {/* Glowing route line on road */}
    <path d="M 0 265 Q 150 260 300 265 Q 450 270 600 265" stroke="#00d4ff" strokeWidth="2" opacity="0.6"
      strokeDasharray="8 4" className="route-line" />
    
    {/* Car */}
    <g transform="translate(220, 235)">
      {/* Car body */}
      <rect x="0" y="8" width="70" height="22" rx="4" fill="#1a2a4a" />
      <rect x="8" y="2" width="50" height="18" rx="6" fill="#243558" />
      {/* Windows */}
      <rect x="12" y="5" width="20" height="12" rx="2" fill="#00d4ff" opacity="0.3" />
      <rect x="36" y="5" width="18" height="12" rx="2" fill="#00d4ff" opacity="0.2" />
      {/* Wheels */}
      <circle cx="12" cy="30" r="7" fill="#050b18" />
      <circle cx="12" cy="30" r="4" fill="#1e2d4a" />
      <circle cx="58" cy="30" r="7" fill="#050b18" />
      <circle cx="58" cy="30" r="4" fill="#1e2d4a" />
      {/* Headlights */}
      <rect x="64" y="14" width="6" height="8" rx="2" fill="#00d4ff" opacity="0.9" />
      {/* Tailights */}
      <rect x="0" y="14" width="4" height="8" rx="1" fill="#ef4444" opacity="0.7" />
      {/* Headlight beam */}
      <polygon points="70,14 70,22 110,10 110,26" fill="#00d4ff" opacity="0.1" />
    </g>

    {/* Glow dots (city lights) */}
    {[[50,220],[90,215],[170,225],[260,215],[350,220],[420,215],[530,220]].map(([x,y],i) => (
      <circle key={i} cx={x} cy={y} r="2" fill="#00d4ff" opacity="0.5" className="pulse-glow" />
    ))}
    {[[130,210],[300,215],[460,210]].map(([x,y],i) => (
      <circle key={i} cx={x} cy={y} r="3" fill="#7c3aed" opacity="0.5" />
    ))}
    
    {/* Stars */}
    {[[100,20],[200,35],[350,15],[450,40],[550,20],[80,60],[310,50],[490,30]].map(([x,y],i) => (
      <circle key={i} cx={x} cy={y} r="1" fill="white" opacity={i%2===0?0.6:0.3} />
    ))}
  </svg>
);

// Animated counter
const AnimatedCounter: React.FC<{ value: string; label: string }> = ({ value, label }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="text-center"
    >
      <div className="text-3xl font-bold text-gradient-cyan mb-1" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
        {value}
      </div>
      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{label}</div>
    </motion.div>
  );
};

const features = [
  { icon: FiZap, title: 'Instant Dispatch', desc: 'Real-time ride booking with immediate driver matching and OTP verification.' },
  { icon: FiShield, title: 'Secure Payments', desc: 'Process payments safely with full transaction history and ride-based billing.' },
  { icon: FiStar, title: 'Smart Subscriptions', desc: 'Unlock discounts on every ride with flexible subscription plans.' },
  { icon: FiUsers, title: 'Driver Network', desc: 'Browse available drivers, manage assignments, and track vehicle details.' },
];

const services = [
  { icon: FiMapPin, title: 'Ride Booking', desc: 'Book rides instantly with pickup and drop locations. Get OTP and fare breakdown in real-time.', color: '#00d4ff' },
  { icon: FiUsers, title: 'Driver Management', desc: 'Register drivers, manage availability, and assign them to active rides.', color: '#7c3aed' },
  { icon: FiCreditCard, title: 'Payment Processing', desc: 'Process ride payments, view payment history filtered by ride, user, or date.', color: '#10b981' },
  { icon: FiStar, title: 'Subscription Plans', desc: 'Purchase plans to get discounted fares on every eligible ride you take.', color: '#f59e0b' },
];

const examplePlans: SubscriptionPlan[] = [
  { id: 1, planName: 'Basic', subscriptionFee: 199, discountPercentage: 20, maxRides: 10, validityDays: 30, active: true },
  { id: 2, planName: 'Plus', subscriptionFee: 399, discountPercentage: 30, maxRides: 20, validityDays: 60, active: true },
  { id: 3, planName: 'Premium', subscriptionFee: 599, discountPercentage: 40, maxRides: 30, validityDays: 90, active: true },
];

const Landing: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlan[]>(examplePlans);
  const [plansFetched, setPlansFetched] = useState(false);
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    subscriptionService.getAllPlans()
      .then((livePlans) => {
        if (active) {
          setPlans(livePlans);
          setPlansFetched(true);
        }
      })
      .catch(() => {
        if (active) {
          setPlans(examplePlans);
          setPlansFetched(false);
        }
      });
    return () => { active = false; };
  }, [isAuthenticated]);

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      {/* HERO SECTION */}
      <section className="relative min-h-screen flex items-center overflow-hidden pt-16">
        {/* Ambient background */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] rounded-full blur-3xl opacity-8"
            style={{ background: 'radial-gradient(circle, rgba(0,212,255,0.08), transparent 70%)' }} />
          <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] rounded-full blur-3xl opacity-8"
            style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.08), transparent 70%)' }} />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid lg:grid-cols-2 gap-12 items-center w-full">
          {/* Left content */}
          <div>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <span className="badge badge-cyan mb-6 inline-flex">
                <FiZap className="w-3 h-3" />
                Urban Mobility Platform
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.6 }}
              className="text-5xl sm:text-6xl lg:text-7xl font-bold leading-tight mb-6"
              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
            >
              Move{' '}
              <span className="text-gradient-cyan">Smarter.</span>
              <br />
              Arrive{' '}
              <span style={{ color: '#a78bfa' }}>Better.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
              className="text-lg mb-10 leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              UrbanGlide is a real-time urban ride dispatch and mobility orchestration system — 
              connecting passengers with drivers through intelligent routing, 
              live OTP verification, and subscription-powered discounts.
            </motion.p>

            {/* Sign up / sign in welcome card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="glass rounded-2xl p-6 max-w-xl"
            >
              <p className="text-xs font-semibold mb-4" style={{ color: 'var(--text-secondary)' }}>
                WELCOME TO URBANGUIDE
              </p>

              <h2 className="text-3xl font-bold mb-3" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                Move smarter, every day.
              </h2>

              <p className="mb-6 text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Sign in to your account or create a new profile to book rides, manage drivers, and unlock premium mobility services.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <Link to="/login" className="btn-secondary w-full justify-center">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary w-full justify-center">
                  Sign Up
                </Link>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <Link
                  to="/register"
                  state={{ role: 'USER' }}
                  className="rounded-xl border p-4 text-left transition-all duration-200 hover:border-cyan-400/50"
                  style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}
                >
                  <div className="text-sm font-semibold">I am a User</div>
                  <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>Book rides and travel with ease.</div>
                </Link>

                <Link
                  to="/register"
                  state={{ role: 'DRIVER' }}
                  className="rounded-xl border p-4 text-left transition-all duration-200 hover:border-violet-400/50"
                  style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}
                >
                  <div className="text-sm font-semibold">I am a Driver</div>
                  <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>Register and earn with UrbanGlide.</div>
                </Link>
              </div>
            </motion.div>
          </div>

          {/* Right: City SVG illustration */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, duration: 0.7 }}
            className="relative hidden lg:block"
          >
            <div className="float rounded-3xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
              <CitySVG />
            </div>
            {/* Floating badge */}
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ repeat: Infinity, duration: 3, delay: 0.5 }}
              className="absolute -top-4 -right-4 glass rounded-xl p-3 border"
              style={{ borderColor: 'rgba(0,212,255,0.3)' }}
            >
              <div className="text-xs font-semibold" style={{ color: '#00d4ff' }}>Ride Booked!</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>OTP: 4521</div>
            </motion.div>
            <motion.div
              animate={{ y: [0, 8, 0] }}
              transition={{ repeat: Infinity, duration: 4, delay: 1 }}
              className="absolute -bottom-4 -left-4 glass rounded-xl p-3 border"
              style={{ borderColor: 'rgba(124,58,237,0.3)' }}
            >
              <div className="text-xs font-semibold" style={{ color: '#a78bfa' }}>Subscription Active</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>30% discount applied</div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* STATS SECTION */}
      <section className="py-16 border-y" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-center text-xs font-semibold mb-8 tracking-widest uppercase" style={{ color: 'var(--text-muted)' }}>
            Platform Overview — Demonstration Values
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <AnimatedCounter value="5" label="Microservices" />
            <AnimatedCounter value="REST" label="API Architecture" />
            <AnimatedCounter value="JWT" label="Authentication" />
            <AnimatedCounter value="3" label="Subscription Plans" />
          </div>
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section id="features" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <span className="badge badge-violet mb-4 inline-flex">Platform Features</span>
            <h2 className="section-title">Built for Modern<br />Urban Mobility</h2>
            <p className="section-subtitle max-w-2xl mx-auto">
              A full-stack microservices platform with real-time dispatch, intelligent fare calculation, and subscription-based discounts.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f, i) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="card group"
                >
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110"
                    style={{ background: 'linear-gradient(135deg, rgba(0,212,255,0.15), rgba(124,58,237,0.15))', border: '1px solid rgba(0,212,255,0.2)' }}>
                    <Icon className="w-5 h-5" style={{ color: '#00d4ff' }} />
                  </div>
                  <h3 className="font-semibold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{f.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{f.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SERVICES SECTION */}
      <section id="services" className="py-24" style={{ background: 'var(--bg-secondary)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <span className="badge badge-cyan mb-4 inline-flex">Services</span>
            <h2 className="section-title">Everything You Need</h2>
            <p className="section-subtitle max-w-xl mx-auto">Manage rides, drivers, payments, and subscriptions from a unified platform.</p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-6">
            {services.map((s, i) => {
              const Icon = s.icon;
              return (
                <motion.div
                  key={s.title}
                  initial={{ opacity: 0, x: i % 2 === 0 ? -20 : 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="card group flex gap-4"
                >
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `${s.color}18`, border: `1px solid ${s.color}33` }}>
                    <Icon className="w-5 h-5" style={{ color: s.color }} />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{s.title}</h3>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{s.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SUBSCRIPTION PLANS SECTION */}
      <section id="plans" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <span className="badge badge-violet mb-4 inline-flex">Subscriptions</span>
            <h2 className="section-title">Simple, Transparent Pricing</h2>
            <p className="section-subtitle max-w-xl mx-auto">
              Choose a plan to unlock discounts on every ride.
              {plans.length > 0 && (plansFetched ? ' Live plans shown below are fetched from the backend.' : ' Indicative pricing; sign in to confirm availability and activate a plan.')}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {plans.map((plan, i) => {
              const isRecommended = i === 1;
              return (
                <motion.div
                  key={plan.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className={`card relative ${isRecommended ? 'glow-violet border-[#7c3aed66]' : ''}`}
                  style={isRecommended ? { border: '1px solid rgba(124,58,237,0.4)' } : {}}
                >
                  {isRecommended && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <span className="badge badge-violet text-xs px-3">Recommended</span>
                    </div>
                  )}
                  <h3 className="text-xl font-bold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{plan.planName}</h3>
                  <div className="text-3xl font-bold mb-4 text-gradient-cyan">
                    {formatCurrency(plan.subscriptionFee)}
                    <span className="text-sm font-normal" style={{ color: 'var(--text-muted)' }}>/plan</span>
                  </div>
                  <ul className="space-y-3 mb-6 text-sm">
                    <li className="flex items-center gap-2">
                      <FiCheck className="w-4 h-4 text-[#10b981] flex-shrink-0" />
                      <span style={{ color: 'var(--text-secondary)' }}>{plan.discountPercentage}% discount on rides</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <FiCheck className="w-4 h-4 text-[#10b981] flex-shrink-0" />
                      <span style={{ color: 'var(--text-secondary)' }}>{plan.maxRides} rides included</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <FiCheck className="w-4 h-4 text-[#10b981] flex-shrink-0" />
                      <span style={{ color: 'var(--text-secondary)' }}>Valid for {plan.validityDays} days</span>
                    </li>
                  </ul>
                  <Link to="/dashboard/subscriptions"
                    className={isRecommended ? 'btn-violet w-full text-center' : 'btn-secondary w-full text-center'}>
                    Get {plan.planName}
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 border-t" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
        <div className="max-w-3xl mx-auto px-4 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <h2 className="text-4xl font-bold mb-4" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              Ready to <span className="text-gradient-cyan">Get Started?</span>
            </h2>
            <p className="text-lg mb-8" style={{ color: 'var(--text-secondary)' }}>
              Create your account and book your first ride in minutes.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/register" className="btn-primary px-8 py-4 text-base">
                Create Free Account
                <FiArrowRight className="w-5 h-5" />
              </Link>
              <Link to="/login" className="btn-secondary px-8 py-4 text-base">
                Sign In
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="py-12 border-t" style={{ borderColor: 'var(--border)', background: 'var(--bg-primary)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, #00d4ff, #7c3aed)' }}>
                <FiZap className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="font-bold" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                Urban<span className="text-gradient-cyan">Glide</span>
              </span>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              UrbanGlide Mobility — Real-Time Urban Ride Dispatch System. University Project Demonstration.
            </p>
            <div className="flex gap-6">
              {['Features', 'Plans', 'Services'].map(l => (
                <a key={l} href={`/#${l.toLowerCase()}`} className="text-xs hover:text-[#00d4ff] transition-colors"
                  style={{ color: 'var(--text-muted)' }}>{l}</a>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
