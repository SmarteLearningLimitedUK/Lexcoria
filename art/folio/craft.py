"""Gilded workshop fittings. Z is up, the pupil is at -Y. Units are metres."""
from kit import band, pillar, lathe, slab, rod, gem, ribbon, group, pick, rock, sin, cos, tau, pi, u
GOLD, EDGE, BRONZE, BARK = 'ed982d','ffda73','994624','662f24'
INDIGO, NAVY, TILE, SEA = '174ca3','112744','206891','04767d'
AQUA, MINT, ICE, PEARL = '2adbff','65ffd9','9ef6ff','ffedc5'
ROSE, RUBY, PURPLE = 'fc6982','ad2741','622997'
IRON='354564'

def pin(x,y,z,r,c=EDGE,kind='gilt',depth=None,n=12):
    rod((x,y,z),(x,y-(depth or r*.55),z),r,c,kind,n,r*.83)

def jewel(x,y,z,r,c=AQUA):
    pin(x,y,z,r*1.28,BRONZE,'gilt',r*.23,8)
    pin(x,y-r*.24,z,r*1.16,EDGE,'gilt',r*.19,8)
    pin(x,y-r*.43,z,r,c,'glass',r*.54,8)

def shaft(x,y,z,r,h,c=NAVY):
    lathe((x,y,z),[(0,1.35*r),(.06*h,1.35*r),(.11*h,r),(.86*h,r),(.94*h,1.28*r),(h,1.28*r)],c,'lacquer',16,smooth=True)
    for k in (.075,.17,.8,.912):
        pillar(x,y,z+h*k,r*(1.38 if k<.1 or k>.9 else 1.1),h*.04,EDGE if k<.1 or k>.9 else GOLD,'gilt',16,bead=.014,smooth=True)

def wheel(x,y,z,r,n=12,c=GOLD):
    band((x,y,z),r*.81,r*.105,c,segments=n*2)
    for i in range(n):
        a=tau*i/n
        rod((x+r*.82*cos(a),y,z+r*.82*sin(a)),(x+r*cos(a),y,z+r*sin(a)),r*.65*pi/n,c,'gilt',5,r*.50*pi/n)
    for i in range(6):
        a=tau*i/6
        rod((x,y,z),(x+r*.81*cos(a),y,z+r*.81*sin(a)),r*.085,EDGE,'gilt',5)
    pin(x,y+r*.1,z,r*.275,BRONZE,'gilt',r*.28)
    jewel(x,y-r*.17,z,r*.155)

def foot(width,depth,c=NAVY):
    for s in (-1,1):
        for side in (-1,1):
            pillar(s*(width*.5-.18),side*(depth*.5-.14),.01,.145,.19,BRONZE,'gilt',8,top=.095,bead=.025)
            pillar(s*(width*.5-.18),side*(depth*.5-.14),.015,.15,.044,EDGE,'gilt',8,bead=.014)
    for i,(z,w,d,h,col,mat) in enumerate([(.1,0,0,.105,GOLD,'gilt'),(.192,-.068,-.055,.163,c,'lacquer'),(.335,.025,.04,.073,EDGE,'gilt'),(.4,-.035,-.018,.088,BARK,'masonry')]):
        slab(0,0,z,width+w,depth+d,h,col,mat,bevel=.041)
    for i in range(-3,4):
        pin(i*width*.126,-depth*.5+.017,.265,.029,EDGE)
    jewel(0,-depth*.5,.264,.106)

def scroll(x,y,z,w,r):
    rod((x-w/2,y,z),(x+w/2,y,z),r,PEARL,'masonry',16)
    for s in (-1,1):
        rod((x+s*w*.49,y,z),(x+s*w*.55,y,z),r*1.132,EDGE,'gilt',12,r*.89)
        rod((x+s*w*.55,y,z),(x+s*w*.6,y,z),r*.62,BRONZE,'gilt',12,r*.34)

def crest(x,y,z,r):
    for k in range(8):
        a=k*pi/4
        rr=r if k%2==0 else r*.58
        rod((x,y,z),(x+rr*cos(a),y,z+rr*sin(a)),r*.22,EDGE if k%2==0 else GOLD,'gilt',4,.005)
    jewel(x,y-r*.18,z,r*.31,MINT)

def plinth(x,y,z,r,h,c=INDIGO):
    lathe((x,y,z),[(0,r*.94),(.16*h,r),(.74*h,r*.91),(.88*h,r),(h,.95*r)],c,'lacquer',24)
    for a in (.13,.86):
        band((x,y,z+h*a),r*.98,.024,GOLD,plane='xy',segments=24)
    for n in range(12):
        a=tau*n/12
        pillar(x+r*.934*cos(a),y+r*.934*sin(a),z+h*.19,r*.037,h*.61,EDGE,'gilt',6)

def press():
    foot(2.74,1.43)
    for x in (-1.03,1.03):
        for y in (-.4,.4):
            shaft(x,y,.47,.124,1.63,SEA)
        jewel(x,-.556,1.01,.097)
        slab(x,0,2,.38,1.28,.21,BRONZE,'gilt',bevel=.053)
        gem(x,0,2.2,.125,.31,AQUA)
    slab(0,0,2.08,2.73,1.08,.272,INDIGO,'lacquer',bevel=.058)
    for i in range(-4,5):
        pin(.275*i,-.555,2.22,.05)
    for z in (2.06,2.334):slab(0,0,z,2.81,1.17,.068,EDGE,'gilt',bevel=.032)
    for z,r in ((2.4,.36),(2.49,.24)):
        pillar(0,0,z,r,.107,GOLD,'gilt',16,top=r*.7,bead=.035)
    group('Screw',(0,0,2.28))
    for n in range(7):
        pillar(0,0,1.25+n*.115,.154,.12,BRONZE,'gilt',16)
        pillar(0,0,1.25+n*.115,.167,.043,EDGE,'gilt',16,bead=.009)
    rod((-.87,0,2.74),(.87,0,2.74),.046,BRONZE,'gilt')
    pillar(0,0,2.54,.121,.32,GOLD,'gilt',16,bead=.054)
    for x in [-.81,.81]:
        pillar(x,0,2.62,.097,.24,SEA,'lacquer',14,bead=.046)
    group('Stamp',(0,0,1.22))
    slab(0,0,1.21,1.71,1.21,.17,BARK,'masonry',bevel=.057)
    slab(0,0,1.144,1.76,1.25,.09,GOLD,'gilt',bevel=.041)
    pillar(0,0,1.37,.4,.1,EDGE,'gilt',16,top=.19)
    group('Crank',(0,-.686,2.19))
    wheel(0,-.686,2.19,.498,16)
    group('Sheet')
    slab(0,-.16,.49,1.33,1.27,.04,PEARL,bevel=.016)
    for i in range(6):
        slab(-.034*(i%3),-.18-i*.079,.531,.91-.128*(i%3),.021,.005,BRONZE)
    scroll(0,-.746,.586,1.28,.084)

def power():
    foot(4.64,1.06,'124468')
    for x in (-1.56,1.56):
        for s in (-1,1):
            shaft(x+s*.51,0,.46,.069,1.75)
        pillar(x,.22,.58,.42,1.51,NAVY,'lacquer',24)
        for z in (.49,.68,1.96,2.135):
            pillar(x,0,z,.539,.14,GOLD if z in (.68,2.135) else INDIGO,'gilt' if z not in (.49,1.96) else 'lacquer',24,bead=.037)
            band((x,0,z+.12),.531,.032,EDGE,plane='xy')
        lathe((x,0,2.268),[(0,.46),(.131,.375),(.19,.135),(.291,.115)],BRONZE,'gilt',24,smooth=True)
        gem(x,0,2.56,.133,.29,AQUA)
        for k in range(5):slab(x-.29,-.451,.87+.226*k,.122 if k%2==0 else .066,.033,.035,PEARL,'gilt')
        group('Coolant' if x<0 else 'Charge',(x,0,.78))
        pillar(x,0,.78,.415,1.2,'189deb' if x<0 else '06dbc9','glass',24,smooth=True)
        pillar(x,0,1.944,.413,.043,ICE,'fall',24)
        group()
    for i in range(3):
        z=.905+i*.43
        rod((-1.156,.141,z),(1.156,.141,z),.125,BRONZE,'gilt',12)
        for x in (-.978,-.47,.47,.978):
            rod((x-.044,.141,z),(x+.044,.141,z),.182,EDGE,'gilt',12)
        group('Pipe'+str(i))
        for side in (-1,1):
            rod((.523*side,.059,z),(.935*side,.059,z),.077,ICE,'fall',10)
        group()
    lathe((0,0,.475),[(0,.55),(.49,.34),(1.21,.38),(1.43,.22)],NAVY,'lacquer',12)
    for z in (.656,1.942):
        pillar(0,0,z,.415,.109,GOLD,'gilt',16,bead=.04)
    group('Rotor',(0,-.292,1.327))
    wheel(0,-.292,1.327,.795,18)
    group()
    for k in range(3):
        jewel((k-1)*.307,-.558,.554,.092,ICE)

def coffer():
    foot(2.66,1.52,SEA)
    slab(0,0,.477,2.46,1.376,.93,'633523','masonry',bevel=.084)
    for n in range(-5,6):
        slab(n*.214,-.688,.481,.212,.084,.855,pick([SEA,'0a6772','0b5368']),"lacquer",bevel=.027)
    for x in (-1.13,-.871,.871,1.13):
        slab(x,0,.465,.125,1.621,.884,GOLD,'gilt',bevel=.03)
        for z in (.616,.835,1.039,1.26):pin(x,-.801,z,.039)
    for z in (.487,1.26):
        slab(0,0,z,2.586,1.61,.115,EDGE,'gilt',bevel=.039)
    for n in range(6):
        scroll(0,-.45+.165*n,1.38,1.72,.078)
    group('Lid',(0,.714,1.376))
    slab(0,0,1.39,2.586,1.603,.124,GOLD,'gilt',bevel=.045)
    for i in range(9):
        a=pi*i/10+.293
        rod((-1.22,.696*cos(a),1.397+.539*sin(a)),(1.22,.696*cos(a),1.397+.539*sin(a)),.146,INDIGO,'lacquer',12)
        for x in (-1.12,-.834,.834,1.12):
            rod((x-.08,.692*cos(a),1.397+.54*sin(a)),(x+.08,.692*cos(a),1.397+.54*sin(a)),.172,GOLD,'gilt',9)
    pin(0,-.786,1.329,.355,NAVY,'lacquer',.087)
    band((0,-.88,1.329),.31,.052,EDGE)
    crest(0,-.893,1.329,.269)
    group('Letter',(0,-.05,1.38))
    slab(0,0,1.38,1.17,.08,.639,PEARL,bevel=.031)
    for s in (-1,1):
        rod((s*.55,-.044,1.978),(0,-.044,1.57),.014,BRONZE,'gilt')
    pin(0,-.065,1.618,.125,RUBY,'lacquer',.038)
    crest(0,-.114,1.618,.087)

def balance():
    foot(1.4,1.006)
    shaft(0,0,.446,.132,1.76,SEA)
    pillar(0,0,2.1,.198,.327,GOLD,'gilt',18,top=.107,bead=.031)
    gem(0,0,2.4,.143,.334,MINT)
    group('Beam',(0,-.12,2.035))
    for s in (-1,1):
        rod((0,-.12,2.035),(s*1.447,-.12,2.035),.091,EDGE,'gilt',8,.041)
        rod((0,-.12,1.808),(s*1.389,-.12,2.035),.056,BRONZE,'gilt',8,.029)
        band((s*1.34,-.12,2.04),.091,.038,EDGE,segments=16)
    pin(0,-.172,2.035,.25,NAVY,'lacquer',.135,16)
    crest(0,-.314,2.035,.243)
    for s in (-1,1):
        x=s*1.34
        group('Port' if s<0 else 'Starboard',(x,-.12,2.035))
        for i in range(3):
            a=i*tau/3+pi/2
            rod((x,-.12,2.035),(x+.53*cos(a),-.12+.53*sin(a),.927),.02,GOLD,'gilt',7)
        lathe((x,-.12,.674),[(0,.069),(.081,.29),(.196,.518),(.25,.574),(.299,.577),(.284,.5),(.16,.14)],GOLD,'gilt',20,smooth=True)
        for j in range(2):
            band((x,-.12,.91+j*.064),.56,.026,EDGE,plane='xy',segments=22)
        gem(x,-.12,.817,.164,.446,AQUA if s<0 else ROSE)

def forge():
    plinth(0,0,.01,1.158,.28,BRONZE)
    for i in range(12):
        a=i*tau/12
        rod((.904*cos(a),.904*sin(a),.226),(.835*cos(a),.835*sin(a),.721),.236,pick(['512126','9b442a','ad6330']),n=9)
    for i in (.33,.586):
        band((0,0,i),1.06,.05,GOLD if i<.4 else IRON,plane='xy',segments=24)
    lathe((0,0,.6),[(0,1.054),(.121,1.08),(.262,.632),(.45,.51),(.74,.828),(.817,1.011)],NAVY,'lacquer',20,smooth=True,aspect=.654)
    for z in (.625,.805,1.356):
        lathe((0,0,z),[(0,.976),(.067,1.022)],GOLD,'gilt',18,aspect=.656)
    rod((-.869,0,1.455),(-1.752,0,1.634),.256,IRON,'lacquer',12,.014)
    rod((-1.021,0,1.496),(-1.137,0,1.518),.248,GOLD,'gilt',12,.216)
    for z,h,col,mat in ((1.39,.192,IRON,'lacquer'),(1.559,.094,EDGE,'gilt'),(1.654,.065,'acbaca','lacquer')):
        slab(0,0,z,2.302,1.325,h,col,mat,bevel=.05)
    pin(0,-.475,1.044,.304,NAVY,'lacquer',.094)
    crest(0,-.609,1.044,.277)
    group('Blank',(0,0,1.72))
    slab(0,0,1.721,1.231,.534,.157,'ff9244','light',bevel=.055)
    for i in (-.4,-.2,0,.2,.4):
        pin(i,-.276,1.799,.04,EDGE)
    group('Hammer',(-1.188,0,2.437))
    rod((-1.248,0,2.437),(.143,0,2.437),.068,BARK,'lacquer',12)
    for n in range(5):
        rod((-1.199+n*.075,0,2.437),(-1.17+n*.075,0,2.437),.086,EDGE,'gilt',10)
    slab(0,0,2.162,.588,.548,.589,INDIGO,'lacquer',bevel=.097)
    for z in (2.048,2.714):
        slab(0,0,z,.619,.635,.143,EDGE,'gilt',bevel=.045)
    jewel(0,-.293,2.467,.177,ROSE)

def evidence():
    foot(2.94,1.45,BARK)
    for j in range(3):
        y=j*.115
        for i in range(2):
            slab((i-.5)*1.249,y,.497+j*.388,1.211,1.264,.361,SEA if (i+j)%2 else INDIGO,'lacquer',bevel=.044)
            slab((i-.5)*1.249,y-.658,.56+j*.388,.758,.056,.218,EDGE,'gilt',bevel=.023)
            pin((i-.5)*1.249,y-.719,.66+j*.388,.093,BRONZE)
    slab(0,.235,1.662,2.59,1.383,.109,EDGE,'gilt',bevel=.038)
    for i in range(3):
        group('Record'+str(i),((i-1)*.72,.11,1.77))
        rollx=(i-1)*.72
        scroll(rollx,.034,1.92,.596,.155)
        rod((rollx-.061,.034,1.92),(rollx+.061,.034,1.92),.166,RUBY,'lacquer',16)
        jewel(rollx,-.132,1.92,.068,MINT)
    group('Warrant',(0,.431,1.775))
    slab(0,.537,1.779,1.84,.168,1.032,BRONZE,bevel=.07)
    slab(0,.418,1.829,1.7,.098,.931,PEARL,bevel=.026)
    for k in range(4):slab(-.242,.347,2.04+k*.158,.982-.073*(k%2),.012,.037,BARK)
    pin(.51,.324,2.239,.223,RUBY,'lacquer',.052)
    crest(.51,.255,2.239,.163)

def die():
    """A flat-backed brass letterpress sort, with a dark vitreous face.
    Orthographic render is cut at the four rivets for variable length labels."""
    def edge(r,d):
        b=r*.222
        return [(x,-d,z+1) for x,z in
                ((r-b,r),(-r+b,r),(-r,r-b),(-r,-r+b),(-r+b,-r),(r-b,-r),(r,-r+b),(r,r-b))]
    previous=edge(.968,0)
    for r,d,c,k in ((1,.08,BRONZE,'gilt'),(1,.18,GOLD,'gilt'),(.955,.23,EDGE,'gilt'),
                    (.873,.23,GOLD,'gilt'),(.853,.2,BRONZE,'gilt'),(.814,.259,EDGE,'gilt'),
                    (.798,.262,GOLD,'gilt'),(.788,.228,BRONZE,'gilt'),
                    (.756,.278,TILE,'lacquer'),(.724,.3,'107380','lacquer'),(.0001,.3,'083352','lacquer')):
        track=edge(r,d)
        ribbon(list(zip(previous+[previous[0]],track+[track[0]])),c,k)
        previous=track
    for sx in (-1,1):
        for sz in (-1,1):
            p=(sx*.788,-.225,1+sz*.788)
            pin(*p,.081,BRONZE,'gilt',.025)
            pin(p[0],-.252,p[2],.062,EDGE,'gilt',.039,6)
            pin(p[0],-.292,p[2],.036,NAVY,'lacquer',.01,6)
        for y in (.92,-.92):
            rod((sx*.486,-.239,1+y),(sx*.33,-.26,1+y),.022,EDGE,'gilt',7,.002)

def imprint():
    """Wax and gold foil impressed with the explorer's compass rose."""
    pin(0,0,1,.911,'66111d','lacquer',.142,60)
    for i in range(34):
        a=i*tau/34
        pin(.815*cos(a),-.059,1+.815*sin(a),.166+.028*sin(6*a),'981329','lacquer',.115,15)
    pin(0,-.16,1,.81,'bc1c33','lacquer',.082,64)
    band((0,-.188,1),.772,.074,RUBY,'lacquer')
    band((0,-.252,1),.655,.018,GOLD,'gilt')
    for i in range(8):
        a=tau*i/8
        r=.583 if i%2==0 else .369
        rod((0,-.274,1),(r*cos(a),-.285,1+r*sin(a)),.131,EDGE,'gilt',4,.005)
    for i in range(16):
        a=tau*(i+.5)/16
        pin(.532*cos(a),-.231,1+.532*sin(a),.028,EDGE,'gilt',.047,8)
    jewel(0,-.327,1,.111,ICE)
