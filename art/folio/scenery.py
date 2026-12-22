"""Lexcoria's moving architecture, written in the same coordinate space as the craft benches."""
from craft import *

def citadel(x,y,z,size,roof=True,tone=INDIGO):
    r=size
    def col(at,rad,h,c,mat="masonry",top=None):
        pillar(x,y,z+r*at,r*rad,r*h,c,mat,14,top=(r*top if top is not None else None),bead=.032*r)
    col(0,1.05,.32,BARK)
    col(.26,.98,2.37,'b87242',top=.792)
    for i in range(6):
        radius=.928-.028*i
        for j in range(11):
            a=tau*(j+.5*(i%2))/11
            slab(x+r*radius*.924*cos(a),y+r*radius*.924*sin(a),z+r*(.36+.34*i),r*radius*.217,r*radius*.521,r*.332,
                 pick(['dd9758','fec386','cf8448','e6a96e','e2a260']),angle=a,bevel=.02*r)
    for h,w,depth,c in [(.04,1.12,.086,GOLD),(.29,1.081,.089,EDGE),(1.998,.929,.064,GOLD),(2.357,1.0,.126,BRONZE),(2.48,1.16,.11,EDGE),(2.58,1.18,.187,tone)]:
        col(h,w,depth,c,'lacquer' if c==tone else 'gilt')
    for i in range(10):
        a=tau*i/10
        slab(x+r*.991*cos(a),y+r*.991*sin(a),z+r*2.73,r*.352,r*.414,r*.444,PEARL,angle=a,bevel=.043*r)
        slab(x+r*.991*cos(a),y+r*.991*sin(a),z+r*3.14,r*.39,r*.458,r*.091,GOLD,'gilt',angle=a,bevel=.024*r)
    for side in (-1,1):
        dx=x+r*side*.41
        slab(dx,y-r*.783,z+1.34*r,r*.187,.133*r,r*.624,NAVY,bevel=.05*r)
        slab(dx,y-r*.841,z+1.41*r,r*.087,.071*r,r*.521,'ffb249','light')
    if roof:
        col(2.78,.768,.811,PEARL)
        for i in range(5):
            k=.942-i*.173
            col(3.42+i*.286,k,.357,tone,'lacquer',k-.203)
            col(3.4+i*.286,k,.052,EDGE,'gilt')
        col(4.85,.087,.334,GOLD,'gilt')
        gem(x,y,z+r*5.08,r*.097,r*.328,MINT)

def battlement():
    for s in (-1,1):
        citadel(s*2.16,.14,0,.453,True,INDIGO if s==-1 else SEA)
        for i in range(4):
            rock(s*2.13+u(-.426,.421),-.23,0,.2,.132,u(.11,.28),'508031','leaf')
    slab(0,.28,.021,4.31,.37,.139,'a66637',bevel=.023)
    slab(0,.28,.148,4.31,.395,.047,PEARL,bevel=.017)
    group('Fanion',(-2.16,.14,2.206))
    ribbon([((-2.16+i*.135,.111+.09*sin(i),2.299-.053*sin(i*.611)),(-2.16+i*.135,.111+.09*sin(i),2.02-.049*sin(i*.611)+(.115 if i==4 else 0))) for i in range(6)],RUBY,'leaf')
    group('Mallet',(1,-.08,.235))
    rod((1,-.08,.213),(.63,-.08,1.24),.049,BARK,'lacquer',9)
    for n in range(5):
        rod((1-.015*n,-.08,.213+.0416*n),(.991-.015*n,-.08,.237+.0416*n),.059,GOLD,'gilt')
    rod((.32,-.08,1.126),(.93,-.08,1.35),.201,IRON,'lacquer',8)
    for x,z in ((.32,1.126),(.829,1.312)):
        rod((x,-.08,z),(x+.11,-.08,z+.04),.214,EDGE,'gilt',8)
    jewel(.63,-.272,1.24,.089)

def tower():
    citadel(0,0,0,.619,False)
    plinth(0,0,1.707,.42,.41)
    group('Cannon',(0,0,2.06))
    rod((-.673,0,1.968),(.822,0,2.37),.297,NAVY,'lacquer',18,.183)
    for k in (0,.131,.374,.953,1.349):
        x=-.686+k
        z=1.971+.267*k
        rod((x,0,z),(x+.148,0,z+.039),.333-.067*k,EDGE if k!=.374 else GOLD,'gilt',18)
    rod((.808,0,2.369),(.847,0,2.381),.148,'0d101b','masonry',16)
    jewel(-.082,-.265,2.117,.185,AQUA)
    group('Power',(0,-.586,.718))
    crest(0,-.586,.718,.38)

def lock():
    plinth(0,0,.01,1.364,.218)
    for side in (-1,1):
        x=side*1.067
        shaft(x,.111,.22,.196,1.603,SEA)
        gem(x,.111,1.771,.207,.426,MINT)
        for k in range(2):
            z=.861+k*.703
            rod((x,.143,z),(x*.526,.143,z),.107,EDGE,'gilt',12)
    pin(0,.354,1.475,1.247,BRONZE,'gilt',.592,32)
    pin(0,-.222,1.475,1.155,INDIGO,'lacquer',.063,32)
    for r,t,c in [(1.193,.079,EDGE),(1.013,.032,GOLD),(.788,.077,BRONZE)]:
        band((0,-.243,1.475),r,t,c)
    for i in range(20):
        a=i*tau/20
        pin(1.102*cos(a),-.276,1.475+1.102*sin(a),.051)
    for i in range(3):
        a=(i+.25)*tau/3
        group('Bolt'+str(i),(0,-.339,1.475))
        rod((.51*cos(a),-.302,1.475+.51*sin(a)),(1.175*cos(a),-.302,1.475+1.175*sin(a)),.094,EDGE,'gilt',8)
        jewel(cos(a)*1.052,-.377,1.475+sin(a)*1.052,.121,AQUA)
    group('Dial',(0,-.369,1.475))
    wheel(0,-.369,1.475,.776,24)
    group('Key',(0,-.642,1.475))
    pin(0,-.504,1.475,.363,NAVY,'lacquer',.181,20)
    band((0,-.667,1.475),.345,.049,EDGE)
    pin(0,-.701,1.562,.097,'110f1b','masonry')
    slab(0,-.716,1.317,.125,.044,.237,'110f1b')

def sigil():
    plinth(0,0,0,1.34,.253,PURPLE)
    band((0,0,.258),1.17,.038,'f391ff','glass',plane='xy')
    group('Spell',(0,0,.28))
    for i in range(8):
        a=i*pi/4
        b=a+pi*.75
        rod((cos(a)*1.111,sin(a)*1.111,.264),(cos(b)*1.111,sin(b)*1.111,.264),.014,MINT,'fall')
        if i in (1,2,3,4,0):
            gem(1.128*cos(a),1.128*sin(a),.251,.086,.258+.413*sin(a),'d470ff')
    for i in range(3):
        band((0,0,.267),.37+.369*i,.019,AQUA,'fall',plane='xy',segments=27)

def span():
    # Near cliffs wrap around the foundations on both sides. Broken courses
    # still connect to the rocky outcrops before a pupil lays the first span.
    for s in (-1,1):
        x=s*2.13
        for j in range(4):
            start=(2.04+j*.22)*s
            rock(start,.079,-.632,.587,.803,.873+.184*j,pick(['774943','824d40','965647']),n=8)
            rock(start,-.445,-.565,.362,.371,.533+.194*j,pick(['513639','805140','b7643f']),n=7)
            if j:
                slab((2.436+j*.181)*s,.021,.366+j*.155,.715,1.167,.134,'ce854f',bevel=.041)
        for j in range(10):
            rock((2.469+u(.08,.514))*s,u(-.401,.186),.84,.147,.214,u(.138,.355),pick(['468751','166443','91b336']),'leaf')
        for j in range(4):
            rock((2.505+j*.072)*s,-.598,.653-.061*j,.217,.175,.208,pick(['21583c','579239']),'leaf')
        for j in range(3):
            rod((x+s*.494,-.491,.625),(x+s*.372,-.822,-.363+j*.084),.042,'236031','leaf')
            for k in range(6):rock(x+s*(.334+j*.125),-.742,.259-k*.113,.094,.065,.105,'4c8747','leaf',n=5)
        # Iron safety cable with hanging chain links and studs, behind the deck.
        for i in range(9):
            a=i*.23
            b=(i+1)*.23
            off=lambda v:(v*s,.476,.536+.274*v*v)
            rod(off(a),off(b),.031,BRONZE,'gilt')
            rod(off(b),(s*b,.477,off(b)[2]-.156),.014,EDGE,'gilt')
            gem(s*b,.462,off(b)[2]-.211,.045,.087,EDGE,kind='light')
        for j in range(4):
            d=.684-.04*j
            slab(x,0,j*.259,d,1.082,.25,('584440','966049','dd9857','dfaa62')[j],bevel=.044)
        for h in (.093,.928,1.097):
            slab(x,0,h,.704,1.216,.123,EDGE,'gilt',bevel=.054)
        for t in (-1,1):
            shaft(x,t*.462,1.196,.088,.655)
            gem(x,t*.462,1.835,.091,.256,MINT)
    for i in range(9):
        x=(i-4)*.393
        group('Span'+str(i),(x,0,1.062))
        slab(x,0,1.026,.388,1.035,.174,PEARL,bevel=.048)
        slab(x,0,.955,.377,1.057,.087,INDIGO,'lacquer',bevel=.024)
        slab(x,0,.872,.381,1.031,.092,EDGE,'gilt',bevel=.022)
        slab(x,0,.62-.023*(i-4)**2,.376,.938,.25+.023*(i-4)**2,'ae6743',bevel=.026)
        jewel(x,-.521,1.004,.059,AQUA)
        for k in (-1,1):
            p=(x,k*.46,1.202)
            pillar(*p,.034,.32,GOLD,'gilt',7)
            rod((x-.195,k*.46,1.52),(x+.195,k*.46,1.52),.026,EDGE,'gilt')

def steps():
    for i in range(6):
        x=(i-2.5)*.684
        h=.396+.32*i
        for j in range(i+1):
            rock(x,.07,.011+.304*j,.525,.619,.441,pick(['70617e','7a6183','575976','807198']))
        slab(x,0,h,.681,.977,.138,'bfbcd3',bevel=.042)
        slab(x,0,h+.132,.708,1.05,.112,'f3ffff',bevel=.042)
        slab(x,-.494,h,.64,.045,.039,GOLD,'gilt')
        if i>0:
            gem(x+.228,.26,h+.217,.065,.412,ICE)
        group('Stone'+str(i))
        jewel(x,-.49,h+.065,.065,AQUA)
        group()
    x=1.68
    shaft(x,.124,2.254,.133,.615)
    group('Beacon',(x,.124,3.016))
    gem(x,.124,2.876,.172,.532,'ffc643',kind='light')
    for i in range(2):
        band((x,.124,3.106),.286+i*.066,.025,EDGE,'gilt','xz' if i==0 else 'yz',segments=26)

def codex():
    # Curved vellum gatherings, a real spine and a hinged gold pen.
    foot(2.74,1.53)
    for s in (-1,1):
        for i in range(3):
            x=s*.983
            rod((x,.412,.454),(x,.531,.772+i*.06),.086,BARK)
        for j in range(7):
            h=.588+j*.046
            col=INDIGO if j==0 else (EDGE if j==1 else pick([PEARL,'ffd991','fff6ce']))
            w=1.64-.014*j
            # 12 separate chords meeting at the binding, with a raised fore edge.
            for i in range(12):
                a=i/12
                b=(i+1)/12
                def z(t,y):
                    return h+.164*sin(t*pi*.976)+.245*y
                pair=[((s*t*w,-.896,z(t,-.896)),(s*t*w,.896,z(t,.896))) for t in (a,b)]
                ribbon(pair,col,'masonry' if j>1 else 'lacquer')
                if j==6:
                    ribbon([((s*t*w,-.91,z(t,-.91)),(s*t*w,-.91,z(t,-.91)-.26)) for t in (a,b)],'cc9346','masonry')
        for i in range(8):
            y=.597-i*.173
            a,b=(.22,.568 if i in (3,7) else .871)
            for j in range(7):
                t=a+(b-a)*j/7
                q=a+(b-a)*(j+1)/7
                rod((s*t*1.55,y,.879+.164*sin(t*pi*.976)+.245*y),(s*q*1.55,y,.879+.164*sin(q*pi*.976)+.245*y),.011,BRONZE)
    rod((0,-.892,.486),(0,.892,.924),.134,INDIGO,'lacquer',12)
    jewel(0,-.91,.486,.108,ICE)
    group('Quill',(.356,-.396,.871))
    quill(.356,-.396,.871)
    group()
    for k in range(3):
        pillar(-1.246,.488,1.06+.131*k,.112 if k!=1 else .174,.145,NAVY if k!=2 else GOLD,'lacquer' if k!=2 else 'gilt',12,bead=.025)
    pillar(-1.246,.488,1.455,.094,.008,'141039','glass')
    group('Bookmark')
    ribbon([((-.16,y,z),(-.05,y,z)) for y,z in [(.41,1.),(-.71,.746),(-.917,.679),(-.984,.319)]],RUBY,'leaf')

def quill(x,y,z):
    def pt(a,f=0):
        return (x+.8*a+.206*a*a+f,y+.28*a+.073*sin(a*3.15)+abs(f)*.225,z+2.218*a-.427*a*a-.67*f)
    rod(pt(0),pt(.179),.008,GOLD,'gilt',6,.047)
    for k in range(18):
        a=.141+k*.046
        rod(pt(a),pt(a+.046),.032*(1-a)+.008,EDGE,'gilt',6)
    for s in (-1,1):
        for j in range(14):
            a=.178+j*.053
            r=(.29 if s<0 else .19)*sin(pi*(j+1)/15)**.59*(.76 if j in (5,11) else 1)
            ribbon([(pt(a+t*.138,s*r*t),pt(a+.069+t*.09,s*r*1.14*t)) for t in (0,.42,.79,1)],pick(['e49022','fab437','ffe587','ffcb47']),'gilt')
    for i in range(3):
        rod(pt(.116+i*.028),pt(.139+i*.028),.058,INDIGO if i==1 else GOLD,'gilt',10)
    jewel(x+.16,y-.028,z+.319,.068)

def spyglass():
    foot(2.84,1.318,SEA)
    for i in range(3):
        y=-.41+.414*i
        scroll(0,y,.66,1.63-i*.09,.18)
        for x in (-.471,.471):
            rod((x,y,.66),(x+.09,y,.66),.193,RUBY,'lacquer',12)
    for x in (-1.124,1.124):
        shaft(x,0,.468,.081,1.214)
        gem(x,0,1.688,.112,.242,MINT)
    group('Loupe',(0,-.04,1.656))
    rod((.45,-.027,1.195),(.982,-.075,.514),.116,BARK,'lacquer',16,.163)
    for i in (.17,.88):
        rod((.45+.532*i,-.027-.048*i,1.195-.681*i),(.495+.532*i,-.027-.048*i,1.14-.681*i),.17,GOLD,'gilt',14)
    pin(0,-.036,1.656,.706,'2aaac1','glass',.058,30)
    for r,w,c in ((.731,.129,BRONZE),(.744,.096,EDGE),(.627,.034,GOLD)):
        band((0,-.093 if c==BRONZE else -.18,1.656),r,w,c)
    for i in range(8):
        a=(i+.5)*tau/8
        jewel(.738*cos(a),-.246,1.656+.738*sin(a),.056,MINT)
    for i in range(10):
        a=.493*pi+.101*i
        rod((.51*cos(a),-.187,1.656+.51*sin(a)),(.51*cos(a+.124),-.187,1.656+.51*sin(a+.124)),.028,ICE,'fall')
    for i in range(4):
        theta=i*tau/4
        rod((0,-.191,1.656),(.226*cos(theta),-.191,1.656+.226*sin(theta)),.021,EDGE,'gilt',5)
    jewel(0,-.21,1.656,.12)

def galleon():
    # Four cargo bays, hinged sails and a waterline which hides the keel.
    lathe((0,0,.047),[(0,1.064),(.231,1.682),(.872,2.43),(.962,2.464)],BARK,'masonry',24,aspect=.32)
    for i in range(4):
        z=.392+.172*i
        r=1.763+i*.224
        lathe((0,0,z),[(0,r),(.043,r+.024)],EDGE if i%2 else GOLD,'gilt',28,aspect=.33)
    for i in range(-3,4):
        x=i*.417
        y=-.725*cos(x*.58)
        pin(x,y,.739,.137,NAVY,'lacquer',.045)
        band((x,y-.037,.739),.106,.025,GOLD,segments=16)
    lathe((0,0,1.016),[(0,2.428),(.126,2.387)],'b26634','masonry',24,aspect=.321)
    for s in (-1,1):
        x=s*1.446
        pillar(x,.1,1.083,.05,1.986,BRONZE,'gilt',9,top=.024)
        rod((x-.632,.1,2.704),(x+.632,.1,2.704),.048,GOLD,'gilt')
        group('Sail'+('A' if s<0 else 'B'),(x,.1,2.704))
        for i in range(5):
            a=(i-2)*.216
            ribbon([((x+a-.108,.103-.252*sin(t*pi),2.707-.982*t),(x+a+.108,.103-.252*sin(t*pi),2.707-.982*t)) for t in [j*.125 for j in range(9)]],PEARL if i%2 else SEA if s<0 else INDIGO,'leaf')
        crest(x,-.16,2.18,.213)
        ribbon([((x,.1,3.148),(x,.1,2.798)),((x+.519,.1,2.993),(x+.52,.1,2.993))],RUBY,'leaf')
        group()
    for i in range(4):
        x=(i-1.5)*.549
        group('Crate'+str(i),(x,-.393,1.135))
        slab(x,-.393,1.135,.51,.45,.467,SEA if i%2 else RUBY,'lacquer',bevel=.05)
        for j in (-1,1):slab(x+j*.152,-.393,1.139,.056,.465,.48,EDGE,'gilt',bevel=.02)
        jewel(x,-.631,1.362,.078)
    group('Wake')
    for i in range(17):
        rock((i-8)*.249,-.473,.03,.31,.196,u(.085,.19),pick([AQUA,ICE,'49c5f9']),'fall')

def orrery():
    plinth(0,0,0,1.257,.26,NAVY)
    for s in (-1,1):
        shaft(s*1.033,0,.217,.13,1.378)
        gem(s*1.033,0,1.617,.117,.313,'67e5ef')
    pin(0,.156,1.44,1.09,INDIGO,'lacquer',.32,36)
    for r,c in ((1.054,GOLD),(.923,EDGE),(.67,BRONZE),(.556,EDGE)):
        band((0,-.173,1.44),r,.042,c)
    for i in range(48):
        a=i*tau/48
        r=.842 if i%4 else .739
        rod((.916*cos(a),-.199,1.44+.916*sin(a)),(r*cos(a),-.199,1.44+r*sin(a)),.013 if i%4 else .029,PEARL,'gilt',5)
    for i in range(3):
        a=pi*.5+i*tau/3
        x=.954*cos(a)
        z=1.44+.954*sin(a)
        group('Era'+str(i),(x,-.269,z))
        jewel(x,-.269,z,.14,[AQUA,MINT,ROSE][i])
    group('Timewheel',(0,-.239,1.44))
    wheel(0,-.239,1.44,.562,19)
    group('Hand',(0,-.368,1.44))
    rod((0,-.368,1.24),(0,-.368,2.211),.066,EDGE,'gilt',7,.021)
    gem(0,-.368,2.001,.093,.249,MINT)
    jewel(0,-.434,1.44,.127)

def keep():
    foot(3.1,1.674)
    for i in range(3):
        group('Wing'+str(i),((i-1)*.936,-.114,.449))
        citadel((i-1)*.936,-.114 if i!=1 else .145,.449,.431 if i!=1 else .558,True,[INDIGO,SEA,RUBY][i])
    group()
    for i in range(-4,5):
        slab(i*.292,-.691,.491,.288,.191,.507,pick(['b57340','ce9368','d3b280']),bevel=.022)
        slab(i*.292,-.691,.983,.181,.224,.131,'face7c',bevel=.017)
    for x in (-.373,.373):
        shaft(x,-.794,.482,.046,.598)
    slab(0,-.808,.469,.512,.163,.68,NAVY,'lacquer',bevel=.052)
    crest(0,-.906,.858,.223)

def arch():
    plinth(0,0,0,1.568,.223,SEA)
    for s in (-1,1):
        shaft(s*.982,0,.214,.178,1.631,SEA)
        plinth(s*.982,0,1.759,.298,.247)
        gem(s*.982,0,1.966,.176,.566,'57fdd2')
        for k in range(8):
            a=k*.63
            rock(s*(1+.212*cos(a)),.18*sin(a),.311+k*.185,.192,.236,.221,pick(['7ca32d','387338','0e8c58']),'leaf')
    for i in range(19):
        a=i*pi/19
        b=a+pi/19
        rod((.97*cos(a),0,1.625+1.055*sin(a)),(.97*cos(b),0,1.625+1.055*sin(b)),.228,pick([PEARL,'edb562','eda542']),'masonry',7)
    band((0,-.092,1.655),.914,.037,GOLD)
    for s in (-1,1):
        group('West' if s<0 else 'East',(s*.846,0,.223))
        for i in range(5):
            x=s*(.086+i*.17)
            h=1.381+.845*cos(x*1.762)
            slab(x,-.024,.216,.166,.134,h,SEA if i%2==0 else '125b67','lacquer',bevel=.023)
            for z in (.421,1.713):
                pin(x,-.132,z,.031,EDGE)
        for z in (.421,1.713):
            slab(.427*s,-.101,z-.045,.84,.042,.083,GOLD,'gilt',bevel=.016)
        jewel(s*.143,-.149,1.111,.091,AQUA)
    group('Wreath',(0,-.258,2.612))
    crest(0,-.258,2.612,.428)

def causeway():
    """Stone gallery crossing the playfield. Its top is the feet datum Z=0."""
    # Wide enough for a cast of three. The plinth extends below the camera,
    # so a cast shadow never has to stand in for a foundation.
    slab(0,0,-.544,5.866,1.402,.452,'45303c',bevel=.056)
    slab(0,0,-.422,5.944,1.46,.245,SEA,'lacquer',bevel=.053)
    for i in range(-5,6):
        slab(i*.548,0,-.124,.541,1.541,.124,pick(['f9d496','f0c381','dbac73','f7d498']),bevel=.031)
        slab(i*.548,-.734,-.401,.531,.049,.212,pick([INDIGO,SEA,NAVY]),'lacquer',bevel=.014)
        pin(i*.548,-.761,-.297,.044)
    for z in (-.216,-.444):
        slab(0,0,z,6.046,1.563,.088,GOLD,'gilt',bevel=.032)
        slab(0,-.785,z+.038,6.043,.027,.024,EDGE,'gilt')
    for i in (-1,1):
        for x in (1.84,2.86):
            slab(x*i,0,-.565,.238,1.683,.543,BRONZE,'gilt',bevel=.04)
            for z in (-.384,-.207): pin(x*i,-.85,z,.052)
    crown=((-0.47,-.774,-.248),(0,-.774,-.487),(.47,-.774,-.248))
    for a,b in zip(crown,crown[1:]):rod(a,b,.037,GOLD,'gilt')
    crest(0,-.875,-.277,.267)

def reliquary():
    """Moon orchard. The three buds open separately as pairs are recovered."""
    plinth(0,.076,.008,1.497,.308,SEA)
    lathe((0,.076,.278),[(0,1.392),(.188,1.299),(.252,1.073)],'607635','leaf',16)
    for i in range(9):
        a=i*tau/9
        x,y=cos(a),sin(a)
        rod((0,0,1.2),(.983*x,.832*y,.466),.238,'62382a','masonry',8,.075)
        rock(1.091*x,.994*y,.473,.278,.301,.218,pick(['256a4f','3e8458','87ac35']),'leaf')
        gem(1.192*x,1.056*y,.516,.052,.16,EDGE,kind='light')
    trunk=[(0,0,.382),(-.077,.05,.87),(.184,.088,1.375),(.004,0,1.866),(.28,.082,2.218),(.11,.135,2.599)]
    for i,(a,b) in enumerate(zip(trunk,trunk[1:])):
        rod(a,b,.397-.057*i,BARK,'masonry',11,.34-.057*i)
    for i in range(4):
        for j in range(14):
            def p(t):
                a=i*pi*.5+t*.285
                r=.36-t*.008
                return r*cos(a)+.07,r*sin(a),.619+t*.101
            rod(p(j),p(j+1),.024,EDGE,'gilt')
    band((0,.562,1.964),1.475,.041,GOLD,'gilt',segments=56)
    for i,(x,z) in enumerate([(-1.015,1.855),(1.044,1.816),(0,2.727)]):
        base=(.117,0,1.2 if i<2 else 2.125)
        joint=(x*.629,.022,z-.336)
        rod(base,joint,.216,BARK,'masonry',10,.148)
        rod(joint,(x,0,z),.148,'8d5133','masonry',8,.077)
        for k in range(12):
            a=k*pi/6
            r=u(.245,.55)
            p=(x+r*cos(a),u(.028,.391),z+r*.852*sin(a))
            rod((x,0,z),p,.052,BRONZE,'masonry',7,.018)
            rock(*p,u(.218,.372),.225,u(.25,.521),pick(['086255','16816a','109578','72c454','b4d646']),'leaf',n=8)
        band((x,-.277,z),.322,.039,EDGE,'gilt',segments=32)
        pin(x,-.292,z,.253,NAVY,'lacquer',.119)
        for k in range(8):
            a=k*pi*.25
            pin(x+.319*cos(a),-.305,z+.319*sin(a),.032,EDGE)
        group('Bloom'+str(i),(x,-.439,z))
        crest(x,-.475,z,.317)
        jewel(x,-.51,z,.133,('4ffff9','ffbf4a','ff88ad')[i])
        for k in range(6):
            a=k*pi/3
            gem(x+.243*cos(a),-.526,z+.237*sin(a)-.063,.031,.112,EDGE,kind='light')
        group()

def scriptor():
    """The archive's brass correction arm and two halves of a torn scroll."""
    foot(3.191,1.772,SEA)
    for s in (-1,1):
        x=s*1.298
        shaft(x,.532,.482,.115,1.897)
        pin(x,.431,2.38,.196)
        jewel(x,.26,2.38,.115)
        group('FolioLeft' if s<0 else 'FolioRight',(.552*s,0,.62))
        slab(.54*s,0,.49,.872,1.419,.092,PEARL,bevel=.025)
        for k in range(8):
            slab(.517*s,.485-.118*k,.581,.625-(.19 if k%4==3 else 0),.031,.014,BARK)
        rod((.99*s,-.621,.636),(.99*s,.676,.636),.177,'ebc485','masonry',16)
        for a in (-1,1):gem(.99*s,a*.662,.536,.096,.251,MINT)
        group()
    rod((-1.31,.552,2.371),(1.31,.552,2.371),.106,BRONZE,'gilt',12)
    rod((-1.31,.321,2.296),(1.31,.321,2.296),.042,EDGE,'gilt',12)
    group('Carriage',(0,0,2.3))
    slab(0,.28,2.119,.628,.614,.493,INDIGO,'lacquer',bevel=.061)
    wheel(0,-.062,2.38,.426,14)
    for x in (-.17,.17):shaft(x,.16,1.773,.074,.44)
    group('Nib',(0,0,1.91))
    lathe((0,-.132,.691),[(0,.012),(.466,.223),(.51,.051),(.611,.17),(.678,.146),(1.207,.138)],EDGE,'gilt',10)
    pin(0,-.252,1.128,.083,NAVY,'lacquer')
    rod((0,-.196,.69),(0,-.347,1.124),.017,NAVY,'lacquer')
    band((0,-.245,1.452),.479,.068,EDGE,segments=40)
    for i in range(8):
        a=i*pi/4
        pin(.461*cos(a),-.277,1.452+.461*sin(a),.048,SEA)
    group()

# Quiet room props. Baked for tap targets so the collection requires no
# renderer, even on an older phone with WebGL and WebGPU both unavailable.
def cushion(x,y,z,w,d,h,colour):
    levels=[]
    for i in range(15):
        a=pi*(i/14-.5)
        levels.append((z+h*sin(a),max(.007,w*cos(a))))
    lathe((x,y,0),levels,colour,'leaf',28,smooth=True,aspect=d/w,variation=.022)

def nursery(sleeping=False):
    # Carved rockers and a moon and stars quilt.
    for y in (-.471,.454):
        for i in range(16):
            x=(i-8)*.184
            p=lambda v:(v,y,.082+.127*v*v)
            rod(p(x),p(x+.184),.07,BRONZE,'gilt',10)
    for s in (-1,1):
        for y in (-.476,.476):
            shaft(s*1.13,y,.196,.123,1.429,'954823')
            gem(s*1.13,y,1.65,.133,.242,AQUA,kind='light')
        slab(s*1.112,0,.517,.183,1.037,.937,'7c3b2b',bevel=.068)
    slab(0,0,.387,2.399,1.128,.214,BARK,bevel=.125)
    slab(0,.492,.56,2.252,.202,.875,'91512d',bevel=.08)
    cushion(0,.132,1.093,1.053,.69,.832,'f7e2b1')
    # A tiny emerald dragon. Rounded hull, two horns and stitched ears.
    for s in (-1,1):
        cushion(s*.652,-.063,1.63,.323,.19,.287,'229279')
        cushion(s*.71,-.192,1.63,.176,.051,.178,'f3ba69')
        lathe((s*.385,.014,1.773),[(0,.197),(.274,.152),(.442,.069),(.558,.011)],EDGE,'gilt',14)
    cushion(0,-.136,1.545,.747,.571,.628,'26ae92')
    for s in (-1,1):
        if sleeping:
            for j in range(8):
                arc=lambda k:(s*(.125+.043*k),-.677,1.65-.074*sin(pi*k/8))
                rod(arc(j),arc(j+1),.027,'252535','leaf')
        else:
            cushion(s*.273,-.655,1.666,.153,.051,.174,'fff9eb')
            cushion(s*.252,-.689,1.686,.119,.055,.147,'211832')
            cushion(s*.216,-.746,1.739,.041,.013,.044,'fff7ca')
        cushion(s*.451,-.583,1.47,.095,.021,.051,'ee9562')
    cushion(0,-.631,1.369,.376,.175,.164,'f3d381')
    for s in (-1,1):cushion(s*.109,-.792,1.403,.036,.027,.041,BARK)
    cushion(0,-.426,.817,.966,.506,.454,'106896')
    for y in (-.608,.508):
        rod((-1.187,y,1.1),(1.187,y,1.1),.107,GOLD,'gilt',12)
        rod((-1.187,y,.517),(1.187,y,.517),.089,BRONZE,'gilt',12)
        for i in range(-4,5):
            shaft(i*.233,y,.529,.041,.587,'b96a36')
    for s in (-1,1):cushion(s*.596,-.642,1.131,.166,.136,.114,'68be81')
    crest(0,-.924,.867,.318)
    for s in (-1,1):
        crest(s*.434,-.913,.776,.094)

def asleep():nursery(True)

def toy():
    for s in (-1,1):
        cushion(s*.489,0,1.411,.263,.168,.255,'ce7741')
        cushion(s*.507,-.147,1.43,.153,.044,.137,'f9c899')
        cushion(s*.451,-.092,.556,.236,.193,.203,'c37942')
    cushion(0,.011,.522,.509,.357,.512,'c26c3e')
    cushion(0,-.234,.424,.319,.129,.301,'ffcd8f')
    cushion(0,0,1.131,.598,.438,.527,'d88749')
    for s in (-1,1):
        cushion(s*.339,-.237,.217,.234,.165,.214,'cb753b')
        cushion(s*.339,-.366,.215,.138,.077,.115,'f6c683')
        cushion(s*.228,-.413,1.215,.074,.048,.094,'291631')
        cushion(s*.205,-.45,1.24,.021,.018,.032,PEARL)
        cushion(s*.134,-.312,.705,.157,.094,.113,RUBY)
    cushion(0,-.423,1.027,.24,.16,.157,'ffde9f')
    cushion(0,-.572,1.059,.072,.044,.051,'3b1d20')
    jewel(0,-.414,.706,.064)

def blocks():
    for x,y,z,c in [(-.341,0,0,SEA),(.346,0,0,RUBY),(0,0,.678,INDIGO)]:
        slab(x,y,z,.676,.67,.672,c,'lacquer',bevel=.064)
        for s in (-1,1):
            slab(x+s*.266,-.362,z+.049,.034,.023,.557,EDGE,'gilt')
            slab(x,-.356,z+.318+s*.256,.558,.023,.046,EDGE,'gilt')
        crest(x,-.393,z+.323,.193)

def redbook():
    slab(0,0,.153,1.04,.264,1.302,PEARL,bevel=.035)
    for y in (-.171,.171):slab(0,y,.107,1.136,.102,1.367,RUBY,'lacquer',bevel=.061)
    pillar(-.536,0,.099,.207,1.372,'861b39','lacquer',21)
    for z in (.188,.333,1.238,1.389):
        pillar(-.536,0,z,.222,.046,EDGE,'gilt',21)
        slab(.083,-.218,z,.899,.021,.039,GOLD,'gilt')
    crest(.074,-.235,.773,.399)

def cup():
    band((.594,0,.687),.32,.099,GOLD,segments=38)
    lathe((0,0,0),[(0,.427),(.071,.483),(.136,.418),(.396,.529),(.996,.585),(1.081,.549),(1.069,.482),(.3,.428),(.23,.038)],'138495','lacquer',32,smooth=True)
    for z,r in [(.06,.49),(.154,.432),(.918,.571),(1.073,.58)]:band((0,0,z),r,.035,EDGE,plane='xy')
    crest(0,-.56,.549,.299)

def slipper():
    cushion(-.237,0,.319,.536,.336,.257,'cc463a')
    cushion(.078,0,.578,.336,.33,.516,'de5342')
    cushion(-.571,-.015,.329,.287,.33,.231,'f9d69a')
    for i,c in enumerate([GOLD,PEARL,'17695b',PEARL]):
        pillar(.078,0,.766+.079*i,.342,.09,c,'leaf',24,bead=.023,smooth=True)
    cushion(.077,0,1.103,.286,.257,.021,'3f2137')
    crest(.057,-.335,.522,.152)

def tablet():
    slab(0,0,.021,1.662,.164,1.214,GOLD,'gilt',bevel=.094)
    slab(0,-.11,.082,1.539,.126,1.085,NAVY,'lacquer',bevel=.053)
    slab(0,-.179,.139,1.354,.057,.971,INDIGO,'lacquer',bevel=.047)
    crest(0,-.257,.621,.389)
    jewel(.743,-.201,.615,.04)

def gallery():
    """A shallow orthographic elevation of the live causeway for still mode."""
    causeway()

def _gunhouse(lit):
    """A broad stone battery; the space below the rampart takes a word label."""
    kit_colour = AQUA if lit else '163359'
    for side in (-1, 1):
        x=side*1.71
        # Actual parapets, roofs, windows and lanterns at the flanks.
        citadel(x,.14,.015,.32,True,SEA if lit else INDIGO)
        for i in range(4):
            slab(x*.834,-.035,i*.244,.42,.705,.232,('d89c61','ffda91')[i%2],bevel=.019)
        jewel(x,-.207,.545,.087,kit_colour)
    # Retaining wall and stepped course under the gun mount.
    slab(0,.125,.05,3.777,.75,.804,BRONZE,bevel=.08)
    for row in range(4):
        for k in range(9):
            x=(k-4)*.41+(.102 if row%2 else -.102)
            slab(x,-.225,.047+row*.208,.4,.344,.2,pick(['fcce84','e8a464','d79749','f5c592']),bevel=.025)
    for z,width in ((.012,4.134),(.788,3.788),(.879,3.602)):
        slab(0,-.137,z,width,1.041,.105,GOLD if z!=.788 else INDIGO,'gilt' if z!=.788 else 'lacquer',bevel=.034)
    for i in (-4,-3,-2,2,3,4):
        x=i*.33
        slab(x,-.158,.971,.212,.376,.232,PEARL,bevel=.034)
        slab(x,-.158,1.185,.232,.399,.062,EDGE,'gilt',bevel=.018)
        pin(x,-.67,.836,.042,GOLD)
    # The chamber faces into the playfield towards the warden.
    plinth(.25,0,.944,.75,.201)
    x,y,z=.352,-.078,1.451
    def pos(k):
        return (x-k*.918,y-k*.397,z+k*.321)
    rod(pos(-.408),pos(1.63),.392,INDIGO,'lacquer',28,.245)
    for k,r,d,col in [(-.51,.223,.098,BRONZE),(-.424,.326,.085,GOLD),(-.347,.411,.125,EDGE),
                       (.371,.413,.083,GOLD),(.484,.388,.05,EDGE),(1.293,.294,.06,GOLD),(1.394,.321,.21,BRONZE),(1.566,.338,.11,EDGE)]:
        rod(pos(k),pos(k+d),r,col,'gilt',28)
    rod(pos(1.668),pos(1.69),.258,'3c2542','lacquer',28)
    rod(pos(1.691),pos(1.693),.19,kit_colour,'fall' if lit else 'lacquer',20)
    for side in (-1,1):
        slab(.25,side*.358,1.073,.693,.112,.449,SEA,'lacquer',bevel=.055)
        pin(.25,side*.423,1.459,.336,BRONZE)
        pin(.25,side*.423-.061,1.459,.297,GOLD)
        jewel(.25,side*.423-.156,1.459,.194,kit_colour)
    # The engraving panel leaves a clear surface for live type.
    slab(0,-.505,.111,3.81,.254,.587,NAVY,'lacquer',bevel=.065)
    for z in (.134,.666):
        slab(0,-.637,z,3.78,.041,.04,EDGE,'gilt',bevel=.01)
    for side in (-1,1):
        for z in (.172,.6):
            pin(1.803*side,-.657,z,.051)
        jewel(1.955*side,-.49,.411,.134,kit_colour)

def battery():
    _gunhouse(False)

def surge():
    _gunhouse(True)
