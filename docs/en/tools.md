---
icon: lucide/wrench
---

# Other tools

The menu also has a [signal generator](#pwm-signal), a [decoder for remote controls](#remote-control) and a [test for optocouplers](#optocoupler). To start one:

1. Take all parts out of the socket. If the tester shows "Remove Short Circuit!", something still connects the pins.
2. Press TEST twice quickly on the result screen to open the menu.
3. Press TEST briefly until the item is marked with `*`, and then hold it for about 0.3 seconds.

**The tester doesn't turn itself off after 60 seconds while one of these tools runs.** It still does if the battery is below 6.4 V, except in the IR detector once it has found the module. Go back to the menu when you've finished.

Connect only what is described here. A voltage from outside can destroy the tester.

## PWM signal

**PWM** switches a pin between 0 and 5 V. The frequency stays the same and you choose how much of the time the signal is on. This dims an LED, for example, or gives a circuit a test signal.

| Holes | What to connect |
| --- | --- |
| **1** and **3** | Ground of your circuit |
| **2** | Signal. A resistor of 680 Ω in the tester limits the current to about 7 mA |

1. Start **PWM** and select a frequency from 100 Hz to 25 kHz: press TEST briefly for the next one and hold it to select.
2. The tester shows `1:- 2:s 3:-` for five seconds, with `-` for ground and `s` for the signal. A brief press skips this.
3. The signal starts at 50 %. Each brief press adds 5 %, and holding TEST takes 5 % away.
4. Press TEST twice quickly to go back to the menu.

![PWM screen: 1000 hertz, 50 percent](images/lcd/pwm.png)

To try it, put the longer lead of an LED into 2 and the shorter one into 1. The LED gets brighter with each brief press. If it stays dark, turn it round.

The output is too weak for motors, relays and LED strips. They need a transistor and their own supply.

## Remote control

**IR detector** shows which code a remote control sends. You can check with it if a remote control and its buttons work. It needs an infrared receiver module with three leads, such as a TSOP38238. A plain photodiode or infrared LED doesn't work.

| Hole | Lead of the receiver module |
| --- | --- |
| **1** | Ground (GND) |
| **2** | Supply (VS), 5 V through 680 Ω |
| **3** | Output (OUT) |

The order of the leads depends on the module, so look it up in its data sheet. A TSOP38238 has OUT, GND and VS, so it needs wires to get to the right holes. Use a module that also works with 3 V, because the resistor lowers the voltage a little.

1. Start **IR detector** with an empty socket. It shows `1:- 2:+ 3:d` for ground, supply and data.
2. Connect the module. When the tester finds it, this line disappears.
3. Point the remote control at the module and press a button.
4. Press TEST once to go back to the menu.

![IR detector screen: NEC 04:08 and below it NEC R](images/lcd/ir.png)

This remote control uses the NEC protocol. `04` is the address of the device and `08` the button, both as hexadecimal numbers. `R` means that the button is still held down.

The tester knows JVC, Kaseikyo (`Kas`), Matsushita (`Mat`), Motorola (`Mot`), NEC, Proton (`Prot`), RC-5, RC-6, Samsung (`Sams`), Sharp and Sony (`SIRC`). Most of them show the address first, but Sony shows the button first.

| What you see | What it means |
| --- | --- |
| The line `1:- 2:+ 3:d` stays | The tester doesn't find the module. Check its leads and the wires |
| A name with `?`, such as `Sams ?` | The signal was damaged. Go closer and try again |
| Only numbers, such as `67:179-89` | The remote control works, but its protocol is unknown. These are the number of pulses and pauses and the length of the first two, in steps of 50 µs |
| Nothing | Try fresh batteries and another remote control. Some remote controls use radio instead of infrared |

## Optocoupler

**Opto Coupler** tests optocouplers with a transistor or triac at the output. An optocoupler has an LED on one side that switches the other side with its light.

It has four connections but the tester only three pins, so you need three wires, for example with a breadboard. Connect the cathode of the LED with the emitter. This is a Sharp PC817, and others with the same four pins are connected in the same way. The letter on its case is the grade, for example A for a CTR of 80 to 160 % at 5 mA ([data sheet](https://media.digikey.com/pdf/Data%20Sheets/Sharp%20PDFs/PC817X%20Series.pdf#page=5)).

![Wiring: pin 1 of the optocoupler, the anode of the LED, to hole 1. Pins 2 and 3, the cathode and the emitter, together to hole 2. Pin 4, the collector, to hole 3](images/optocoupler.svg)

The dot on the case marks pin 1. Others have their pins in a different order, so check the data sheet. For one with a triac, connect the cathode with one of the two output pins. You can swap the three holes, because the tester finds out which wire is which.

1. Start **Opto Coupler**. The tester shows "Start".
2. Connect the wires and press TEST briefly. Press it again for the next part.
3. Press TEST twice quickly to go back to the menu.

![Opto Coupler screen: BJT, CTR 90 percent, If 5173 microamperes, t_on 3.5 microseconds, t_off 18.3 microseconds, Vf 1184 millivolts](images/lcd/optocoupler.png)

| Label | Meaning |
| --- | --- |
| BJT or Triac | Type of the output. A triac shows only Vf below it |
| CTR | Current transfer ratio: the current of the output as a percentage of the current through the LED |
| If | Current through the LED while the CTR was measured |
| t_on, t_off | Time until the output switches on and off, up to about 0.2 ms. The tester doesn't show a longer time, and without t_on it doesn't show t_off either. With a CTR below about 80 %, both are missing |
| Vf | Forward voltage of the LED |

The CTR depends on the current through the LED. Up to about 90 %, the tester measures it with about 5 mA like many data sheets, so you can compare the values. With a higher CTR, it reduces the current to protect its pins, for example to 1.7 mA for 130 %. There, the CTR is usually lower than at 5 mA. Then compare it with a known-good optocoupler of the same type, or use the curve in the data sheet for the shown If.

A solid-state relay with MOSFETs is shown as BJT. A CTR means nothing for it, and the tester usually leaves out CTR and If.

"None" means that the tester found no LED or that the output didn't switch. Check the wiring first, above all the connection between cathode and emitter. If a known-good optocoupler of the same type works with the same wires, the one you're testing is probably faulty. The tester also shows "None" for good parts with two LEDs in opposite directions, with a logic output, or that need more than about 5 mA.

---

This page is based on the firmware's source code and on the chapter "Operation" of the [ComponentTester 1.57m manual](https://github.com/madires/Transistortester-Warehouse/blob/f179bb71ac35fdba88ae77c8d99fa48bf65704ab/Documentation/English/ctester-1.57m.pdf) by Markus Reschke. The screens come from the simulator.
