# Home board diff

Original boards are immutable. The app no longer imports `uksf.css`. Custom properties are not painted differences and are omitted. Visual properties are colour, type, box, and spacing.

## Home-1

- Pixels different from the original: 28323. These are the painted result of pick 8B: the three quiet buttons grow from 32px to 36px and the funding row and sidebar grow by 4px.
- Pick corrections: 6
- Unintended visual differences: 0
- Original button heights: Read the WARNO 42px, Donate 32px, Open 32px, Join 32px

### Pick 8B

- 3/1/1 aside.side height: original 1209px, app 1213px
- 3/1/1/2 div.pn fd height: original 162.5px, app 166.5px
- 3/1/1/2/3 div.fm height: original 32px, app 36px
- 3/1/1/2/3/1 span.btn q sm height: original 32px, app 36px
- 3/1/1/3/0/2 span.btn q sm height: original 32px, app 36px
- 3/1/1/4/0/2 span.btn q sm height: original 32px, app 36px

### Unintended

- none

## Home section boards

| Board | Size | Regenerated | Note |
|---|---|---|---|
| Home-1-Home.dc.html | 1440x1388 | yes | Desktop member home |
| Home-2-Notifications.dc.html | 1440x900 | no | Bell panel open |
| Home-3-Notifications-empty.dc.html | 1440x900 | no | Bell panel empty |
| Home-4-Profile-menu.dc.html | 1440x900 | no | Profile menu |
| Home-5-New-LOA.dc.html | 1440x900 | no | New LOA dialog |
| Home-6-Impersonating.dc.html | 1440x900 | no | Viewing as another member |
| Home-7-New-version.dc.html | 1440x900 | no | New version strip |
| Home-8-Applicant.dc.html | 1440x1171 | no | Applicant home |
| Home-9-Live-op.dc.html | 1440x1470 | no | Live operation |
| Home-10-No-main-op.dc.html | 1440x1388 | no | No main operation |
| Home-11-No-action.dc.html | 1440x1317 | no | No action needed |
| Home-12-TeamSpeak-empty.dc.html | 1440x1209 | no | TeamSpeak empty |
| Home-13-Stop-viewing.dc.html | 1440x900 | no | Stop viewing in the profile menu |
| Home-14-Funding-states.dc.html | 1440x1208 | no | Funding card states |
| W-Home-1-Home-fix.dc.html | 1024x1388 | no | 1024 home |
| Mobile-116-Tablet-Home.dc.html | 768x2190 | no | Tablet home |
| Mobile-12-Phone-Home.dc.html | 375x1964 | no | Phone home |
| Mobile-22-Phone-Home-signed-out.dc.html | 375x1862 | no | Phone home signed out |

Boards without a route are not assembled from the component library yet. Their original files stay the reference until that state is built.
