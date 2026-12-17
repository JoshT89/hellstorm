"""Render Pit Signal at 180 BPM. Offline only. Requires numpy, scipy and soundfile."""
from pathlib import Path
from functools import lru_cache
import numpy as np
from scipy import signal
import soundfile as sf

OUT = Path(__file__).resolve().parents[1] / "public"
SR, BPM, BARS = 48000, 180, 64
STEP = SR * 60 // (BPM * 4)
N = BARS * 16 * STEP
rng = np.random.default_rng(2089)
TAU = np.pi * 2
sin, exp = np.sin, np.exp


def track():
    return np.zeros((N, 2), np.float32)


drums, bass, atmosphere, combat = (track() for _ in range(4))
duck = np.ones(N, np.float32)


def seconds(length):
    return np.arange(round(SR * length)) / SR


def hz(note):
    return 43.65353 * 2 ** (note / 12)


def filt(x, freq, mode="lowpass", order=2):
    sos = signal.butter(order, freq, mode, fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def air(t, lo, hi):
    a = filt(rng.normal(size=len(t)), (lo, hi), "bandpass")
    return a / np.std(a)


def env(t, rise=.003, release=.012):
    return np.clip(np.minimum(t / rise, (t[-1] - t) / release), 0, 1)


def put(bus, step, sample, gain=1., pan=0.):
    i = round(STEP * step) % N
    data = sample if sample.ndim == 2 else sample[:, None]
    data = data * (gain * np.sqrt([1 - pan, 1 + pan]))
    end = min(i + len(data), N)
    bus[i:end] += data[:end-i]
    # Wrap cymbal, delay and reverb tails through the start of the loop.
    if end-i < len(data):
        bus[:len(data)-(end-i)] += data[end-i:]


def pump(step, strength):
    t = seconds(.21)
    vol = 1 - strength * np.exp(-np.maximum(0, t - .017) * 22)
    i = (round(step * STEP) + np.arange(len(t))) % N
    duck[i] = np.minimum(duck[i], vol)


def kick():
    t = seconds(.27)
    phase = TAU * (49*t + 3.65*(1-exp(-t*34)) + .77*(1-exp(-t*360)))
    body = sin(phase) + .22*sin(phase*2.02)*exp(-22*t)
    clack = air(t, 1200, 8100) * exp(-340*t) * .49
    return np.tanh(1.84*body*exp(-14*t)+clack)*env(t,.00035,.04)


def snare():
    t = seconds(.33)
    body = sin(TAU*(187*t + 1.2*(1-exp(-t*90))))*exp(-25*t)
    ring = sin(TAU*339*t)*exp(-33*t)
    snap = air(t, 1100, 10000)*(.37*exp(-18*t) + .58*exp(-97*t))
    tail = air(t, 5400, 14600)*exp(-12*t)*.13
    return np.tanh(1.24*body + .32*ring + snap + tail)*env(t,.0005,.04)


def cymbal(length, decay):
    t = seconds(length)
    metal = sum(sin(TAU*f*t+2.8*sin(TAU*f*.724*t)) for f in (3149,4262,5218,6776))
    hiss = air(t, 5900, 15900) + .35*air(t, 3000, 8600)
    return filt((hiss+.22*metal)*exp(-decay*t)*env(t,.0008,.05),4000,"highpass")


K, S = kick(), snare()
hats = [cymbal(.10, 54+i*6) for i in range(4)]
open_hat, crash = cymbal(.32, 15), cymbal(1.8, 2.8)


@lru_cache(None)
def reese(note, length, voice, bend=0):
    """Dry mono sub underneath a stereo, swept, phase-modulated mid bass."""
    t = seconds(length * STEP/SR)
    u = t/t[-1]
    f = hz(note)*2**((bend*u**3+1.9*exp(-t*55))/12)
    p = TAU*np.cumsum(f)/SR
    sub = .61*sin(p)+.067*sin(2*p)
    stereo = []
    for side in (-1, 1):
        q = 2*p + side*(.085+TAU*1.04*t)
        teeth = sum(sin(q*i)/i for i in range(1, 18))
        sister = sum(sin((2*p*1.009+.3)*i)/i for i in range(1, 13))
        if voice == 0:  # sustained chainsaw
            growl = .5*(teeth+sister)+sin(2*p+2.1*sin(q)*sin(3.8*u))
            motion = .54+.46*sin(5.7*u+.25)**2
        elif voice == 1:  # descending FM stab
            growl = sin(q+(1.1+6.8*(1-u)**2)*sin(3*p))+.42*sister
            motion = (1-u)**.5
        elif voice == 2:  # modulated metallic bass
            growl = sin(q+(2+3*sin(6.3*u))*sin(5*p+.4*sin(q)))+.34*teeth
            motion = .5+.46*sin(8*u+1.3)
        else:  # short palm-muted hit
            growl = teeth+sin(3*p+.84*sin(4*p))+.65*sister
            motion = exp(-4.6*u)
        drive = np.tanh(2.5*growl)
        mids = filt(drive,(106,620),"bandpass")
        upper = filt(drive,(620,3300),"bandpass")
        layer = (.36*mids+.25*motion*upper)*(.38+.62*motion)
        stereo.append((sub+layer)*env(t,.004,.019))
    return np.column_stack(stereo)


@lru_cache(None)
def bell(note):
    t = seconds(3.8)
    p = TAU*hz(note+36)*t
    sound = sum(sin(p*part)*amp*exp(-t*decay) for part,amp,decay in
                [(.5,.45,2),(1,.75,1.6),(1.012,.24,1.75),(1.193,.4,2.6),
                 (2.004,.41,3.3),(2.73,.29,3.9),(4.12,.28,5.1),(6.2,.18,9)])
    return sound*env(t,.003,.1)


@lru_cache(None)
def horn(note, length):
    t = seconds(length*STEP/SR)
    base = TAU*hz(note+12)*(t+.008*(1-exp(-40*t)))
    a = []
    for d in (-1,1):
        sound = sum(sin(base*ratio+TAU*d*t*drift) for ratio,drift in
                    [(1,.56),(1.009,1.7),(1.5,.94),(2.006,1.1),(3,1.62)])
        a.append(filt(np.tanh(sound*1.65), (120,1200),"bandpass"))
    return np.column_stack(a)*env(t,.018,.13)[:,None]


@lru_cache(None)
def shred(note, length):
    t = seconds(length*STEP/SR)
    p = TAU*hz(note+12)*(t+.003*(1-exp(-125*t)))
    waves = []
    for s in (-1,1):
        x = sin(p+TAU*t*s*.89)+sin(p*1.498)+.39*sin(2*p+.6)
        x += .16*air(t, 600, 4900)*exp(-65*t)
        waves.append(filt(np.tanh(x*5), (180,3900),"bandpass",3))
    return np.column_stack(waves)*(env(t,.001,.017)*exp(-2.7*t))[:,None]


# Sixteenth-note positions, lengths, semitone offsets and articulation.
riffs = [
    [(0,6,0,0),(6,2,1,3),(9,3,0,1),(12,4,-2,2)],
    [(0,3,0,1),(3,4,0,2),(8,2,6,3),(10,5,1,0)],
    [(0,7,0,2),(7,2,0,3),(10,3,3,1),(13,3,1,3)],
    [(0,4,-2,0),(5,2,-2,3),(7,3,1,1),(10,5,0,0)],
    [(0,2,0,3),(2,2,0,3),(4,5,0,1),(10,6,6,2)],
    [(0,7,1,0),(8,2,1,3),(10,2,0,3),(12,3,-2,1)],
    [(0,5,0,2),(6,2,6,1),(8,3,3,3),(11,5,1,0)],
    [(0,3,0,0),(3,3,0,1),(6,2,-2,3),(8,4,1,2),(13,2,1,1)]
]
kicks = [[0,10],[0,7,10],[0,10,14],[0,3,10],[0,6,10],[0,10,15],[0,9,10],[0,3,7,10]]
for b in range(BARS):
    at, j = b*16, b%8
    half = 32 <= b < 36
    build = 36 <= b < 40
    fill = j == 7
    roll = b in (15,31,39,55,63)
    seq = (j+[0,2,4,6,0,5,2,4][b//8]) % 8
    shift = [0,0,0,0,1,1,-2,0][j] if 16<=b<32 else 0
    if j==0:
        put(drums,at,crash,.203,-.35)
        put(drums,at+.13,crash,.14,.55)
    if fill:
        put(atmosphere,at+4,crash[::-1],.17)
    if j in (0,4) or half:
        put(atmosphere,at,horn(shift+(1 if j==4 else 0),11),.19)
    if j in (0,2,4,6) or half or build:
        melody = [12,13,6,7,13,12,3,1] if b<32 else [12,19,13,6,12,13,18,13]
        put(atmosphere,at,bell(melody[j]),.174 if not half else .26,-.19)
        if j in (2,6) or half or build:
            put(atmosphere,at+6,bell(melody[(j+1)%8]),.144,.33)
            put(atmosphere,at+11,bell(melody[(j+1)%8]-12),.119,-.32)
    pattern = riffs[seq]
    if half or build:
        pattern = [(0,14,[0,1,0,6,-2,1,1,0][j],0)]
    for pos,dur,root,voice in pattern:
        if roll and pos>=10:
            continue
        if roll:
            dur=min(10-pos,dur)
        bend = -5 if pos+dur>=15 and j in (1,3,6) else 0
        put(bass,at+pos,reese(root+shift,dur,voice,bend),.91 if not build else .48)
        put(combat,at+pos,shred(root+shift,min(dur,3)),.26)
        if dur>=5:
            put(combat,at+pos+3,shred(root+shift,1),.19)
    for step in ([0,10] if half else [0,4,8,12] if build else kicks[j]):
        if roll and step>=11:
            continue
        put(drums,at+step,K,1 if step in (0,10) else .86)
        pump(at+step,.88)
    for step in ([8] if half else [4,12]):
        put(drums,at+step,S,.94)
        put(drums,at+step+.108,S,.21,.17)
        pump(at+step,.48)
    # Syncopated ghost notes, shuffled hats, offbeat open hats and clipped fills.
    for step in ([7,11,14] if j%2 else [3,6,9,15]):
        if not half and not build:
            put(drums,at+step+.055,S,.114 if step!=6 else .19,-.18)
    for step in range(16):
        if roll and step>11:
            continue
        if half and step%2:
            continue
        gain = [.084,.041,.137,.055][step%4]*rng.uniform(.86,1.1)
        put(drums,at+step+.044*(step%2),hats[step%4],gain,.19)
        if step%4==2:
            put(drums,at+step,open_hat,.097,-.34)
            put(combat,at+step,crash[:14500]*np.linspace(1,0,14500),.074,.35)
        if step in (2,5,7,11,14):
            put(combat,at+step+.028,S,.123 if step!=7 else .22,.26)
        if build and step%(4 if j==4 else 2 if j==5 else 1)==0:
            put(drums,at+step,S,.26+.22*step/16)
    if fill:
        for step in ([10,11,12,13,13.5,14,15] if roll else [11,13,14.5,15]):
            put(drums,at+step,S[:3900]*np.linspace(1,0,3900),.32+(step-10)*.056,.28*sin(step))
    if b in (15,31,39,55,63):
        t = seconds(1.96)
        sweep = air(t,460,11600)*(t/2)**3*env(t,.02,.065)
        put(atmosphere,at-8,sweep,.19)
        put(atmosphere,at-8,sin(TAU*(110*t+96*t**2))*env(t,.9,.05),.062)


def room(bus, duration, decay, gain):
    t = seconds(duration)
    for ch in (0,1):
        impulse = air(t,320,7400)*exp(-decay*t)*env(t,.026,.12)
        impulse[:880] = 0
        impulse *= gain/np.linalg.norm(impulse)
        tail = signal.fftconvolve(bus[:,ch],impulse.astype(np.float32))
        bus[:,ch] += tail[:N]
        bus[:len(tail)-N,ch] += tail[N:]


room(drums,.36,18,.126)
room(atmosphere,2.9,2.3,.59)
room(combat,.48,12,.164)
atmosphere += .25*np.roll(atmosphere[:,::-1],3*STEP,axis=0)
drums[:] = np.tanh(drums*1.22)
bass *= duck[:,None]
combat *= (.46+.54*duck[:,None])
master = drums + bass + atmosphere*(.61+.39*duck[:,None])
for name, bus, level in [("pit-signal",master,.68),("pit-signal-combat",combat,.83)]:
    mix = level*np.tanh(1.31*filt(bus,25,"highpass"))
    file = OUT/(name+".mp3")
    sf.write(file, mix, SR, bitrate_mode="VARIABLE", compression_level=.31)
    check, rate = sf.read(file, dtype="float32")
    assert len(check)==N and rate==SR and np.isfinite(check).all() and np.max(abs(check))<1
    print(name, check.shape, "rms", np.sqrt(np.mean(check**2)), "peak", np.max(abs(check)))
