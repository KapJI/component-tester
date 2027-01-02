---
icon: circuit/capacitor
---

# Capacitors

The tester shows the capacitance of a capacitor, its series resistance (ESR) and, for larger ones, its leakage. That's enough to sort capacitors and to find bad ones. It's not a precise LCR meter, so allow for some difference from the printed value.

## Connect the capacitor

1. **Disconnect the circuit from all power**, including batteries.
2. **Discharge the capacitor**, even if it's small. A charged capacitor can destroy the tester. Use a resistor, and check with a multimeter that no voltage is left.
3. Take it out of its circuit. The tester can't measure it correctly while other parts are connected.
4. Put the leads into holes with different numbers, for example 1 and 3. A capacitor without polarity works either way round. If it's polarised, as most electrolytic capacitors are, put the positive lead into the hole with the higher number, here 3. The tester measures the capacitance and leakage in that direction.

    **The tester also applies reverse voltage to a polarised capacitor, whichever way round it is.** To find the type of part, it briefly tries both directions with up to 5 V through 680 Ω. For the ESR it sends very short pulses in both directions. Manufacturers [warn against reverse voltage](https://www.nichicon.co.jp/english/series_items/catalog_pdf/e-al_guide.pdf), so we can't promise that the test is harmless for every capacitor. If in doubt, don't test one that you can't replace.

5. Press TEST briefly. Large capacitors can take several seconds.

## What you see

![Result screen: Capacitor, 12.11 microfarads, ESR 1.39 ohms, Leak 3.63 microamperes, between pins 1 and 3](images/lcd/capacitor.png)

This electrolytic capacitor shows all three values. The tester doesn't measure the leakage of smaller capacitors, such as this film capacitor:

![Result screen: Capacitor, 470.0 nanofarads, ESR 0.37 ohms, between pins 1 and 3](images/lcd/capacitor-film.png)

| Value | Measured for | Meaning |
| --- | --- | --- |
| Large number | About 5 pF to 100 mF (100,000 µF) | Capacitance |
| ESR | 10 nF and more | Resistance in series with the capacitor |
| Leak | About 4.7 µF and more | Leakage, calculated from how fast the capacitor loses its charge |

A larger capacitor can also have no ESR or **Leak** on the screen:

- **ESR** is missing if the measurement failed, for example because the result wasn't above the resistance of the socket that the tester subtracts. Above 1,000 µF the tester shows 0.00 Ω in that case. This means that the ESR is too low to measure, not that there is none.
- **Leak** is missing if the tester found no loss of voltage. The leakage is then too low to measure this way.

1 µF is 1,000 nF, and 1 nF is 1,000 pF. A capacitor marked 104 has 100 nF: 10 and four zeros, in pF.

## Is the capacitor still good?

Look at all the values together. An old electrolytic capacitor can still have the right capacitance and a much too high ESR.

- **Capacitance:** compare it with the printed value and its tolerance, which is often ± 20 % for electrolytic capacitors. If it's much lower, replace the capacitor. Too high a value can come from leakage, because charging then takes longer.
- **ESR:** compare it with a new capacitor of the same type, capacitance and voltage in this tester. If it's several times higher, replace the capacitor. Data sheets often give the value at 100 kHz, so it can be different here.
- **Leak:** compare it with a new capacitor of the same type too. The table helps if you don't have one. It has typical values from tests by the author of ComponentTester, not limits for good and bad. A much higher value is a reason to look closer.

| Good electrolytic capacitor | Typical leakage in those tests |
| --- | --- |
| 10 to 220 µF | 1 to 3 µA |
| 330 to 470 µF | 4 to 5 µA |
| 470 to 820 µF | 4 to 7 µA |
| More than 1,000 µF | 5 to 7 µA for each 1,000 µF |

The tester measures the leakage at only about 0.3 to 1.3 V. A capacitor can look good here and still leak at its rated voltage.

## Limits

- **Below about 100 pF**, the socket and the position of the leads make a visible difference, and the tester counts in steps of about 1 pF. Use the same holes when you compare parts. [Adjustment](adjust.md) measures the capacitance of the empty socket so that the tester can subtract it.
- **ESR of small capacitors** isn't reliable. For example, a 10 nF capacitor showed 108 Ω on one LCR-T4. Use the ESR for electrolytic capacitors.
- **Very low ESR**, as in polymer capacitors, can't be measured well. The display has steps of 0.01 Ω, but one step of the tester's converter is about 0.15 Ω. The tester averages many readings, but the contacts in the socket also add some resistance.
- **Many ceramic capacitors**, such as X5R and X7R, lose capacitance when there's a voltage across them. The tester measures at about 1 V, so they can have much less in their circuit.

## Unexpected results

| The tester shows | Possible reason |
| --- | --- |
| No component | The capacitor is below 5 pF, above 100 mF or open inside, or a lead has no contact |
| A resistor | The capacitor has a short circuit or leaks a lot |
| One or two diodes | An electrolytic capacitor [leaks a lot](troubleshooting.md#a-capacitor-is-shown-as-a-diode), or it's a capacitor for memory backup (supercapacitor), which the tester can't measure |
| No ESR for 10 nF or more, or 0.00 Ω above 1,000 µF | The ESR isn't above the resistance of the socket that the tester subtracts. If this happens with ordinary capacitors, repeat the [adjustment](adjust.md) with a short solid wire |
| [Remove part](troubleshooting.md#remove-part) | The capacitor is still charged. Take it out and discharge it |
| About 50 µF without a part | This can happen when a power adapter or voltage converter powers the tester. Use a 9 V battery |

## How it measures

The method depends on the capacitance:

| Capacitance | Method |
| --- | --- |
| Up to about 4.7 µF | Charges the capacitor through 470 kΩ and measures the time until it reaches about 1.1 V |
| About 4.7 to 47 µF | Charges it through 680 Ω in pulses of 1 ms and counts them until it reaches 0.3 V |
| More than about 47 µF | The same with pulses of 10 ms, at most 500 of them |

For the ESR, the tester sends very short pulses of about 7 mA through the capacitor in both directions and measures the voltage during each pulse. The result is roughly comparable to a measurement at 1 to 10 kHz. For the leakage, it charges the capacitor, waits 0.1 or 1 second and measures how much voltage is lost.

To compare several capacitors, use the [RCL Monitor](rcl-monitor.md). It shows the capacitance and ESR again and again.

---

This page is based on the firmware's source code and on sections 4.3 and 4.8 of the [ComponentTester 1.57m manual](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf) by Markus Reschke. The typical leakage values are from section 4.3. The advice about reverse voltage is in Nichicon's [guidelines for aluminum electrolytic capacitors](https://www.nichicon.co.jp/english/series_items/catalog_pdf/e-al_guide.pdf), section 1(4). The value of 108 Ω was measured with an early build of ComponentTester+. The screens come from the simulator.
