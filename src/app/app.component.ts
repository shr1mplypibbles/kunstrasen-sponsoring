import { ChangeDetectorRef, Component, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatDividerModule } from '@angular/material/divider';
import { CoreShapeComponent, StageComponent } from 'ng2-konva';
import { StageConfig } from 'konva/lib/Stage';
import { RectConfig } from 'konva/lib/shapes/Rect';
import { LineConfig } from 'konva/lib/shapes/Line';
import { CircleConfig } from 'konva/lib/shapes/Circle';
import { ArcConfig } from 'konva/lib/shapes/Arc';
import { Tile } from './models/sponsoring.model';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatStepperModule,
    MatButtonModule,
    MatInputModule,
    MatFormFieldModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatCardModule,
    MatIconModule,
    MatToolbarModule,
    MatDividerModule,
    StageComponent,
    CoreShapeComponent
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('stepper') stepper!: MatStepper;

  // Spielfeld-Konstanten
  readonly COLS = 56;
  readonly ROWS = 36;
  readonly TILE_SIZE_METERS = 1.88;
  readonly PRICE_PER_TILE = 50;
  readonly CELL_PX = 16; // Pixelgröße pro Kachel im Canvas (56*16 = 896px, 36*16 = 576px)

  // Konva Konfigurationen
  stageConfig: StageConfig = {
    width: this.COLS * this.CELL_PX,
    height: this.ROWS * this.CELL_PX
  };

  tiles: Tile[] = [];
  tileConfigs: RectConfig[] = [];
  pitchMarkings: { lines: LineConfig[]; circles: CircleConfig[]; arcs: ArcConfig[] } = { lines: [], circles: [], arcs: []};

  // Interaktions- & Statusvariablen
  isDragging = false;
  dragMode: 'select' | 'deselect' = 'select';
  isPitchLocked = false;

  // Forms
  personalForm!: FormGroup;
  paymentForm!: FormGroup;
  selectedPaymentMethod: 'invoice' | 'direct' = 'invoice';
  uploadedImagePreview: string | null = null;
  private isMessageManuallyEdited = false;

  //* Die Werte der bereits gekauften Quadrate
  boughtCount = 0;
  boughtPrice = 0;
  boughtArea = '0.00';

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.initPitch();
    this.initForms();
  }

  // ==========================================
  // SCHRITT 1: KONVA SPIELFELD INITIALISIERUNG
  // ==========================================
  private initPitch(): void {
    this.tiles = [];
    // Beispielhaft ein paar bereits verkaufte Kacheln simulieren
    const preSold = new Set(['']); //! hier kann man zu Demo-Zwecken die tile IDs eingeben

    for (let row = 0; row < this.ROWS; row++) {
      for (let col = 0; col < this.COLS; col++) {
        const id = `${col}-${row}`;
        this.tiles.push({
          id,
          col,
          row,
          x: col * this.CELL_PX,
          y: row * this.CELL_PX,
          width: this.CELL_PX,
          height: this.CELL_PX,
          status: preSold.has(id) ? 'sold' : 'available'
        });
      }
    }

    this.updateKonvaRects();
    this.buildPitchMarkings();
  }

  private updateKonvaRects(): void {
    this.tileConfigs = this.tiles.map((tile) => {
      let fill = (tile.col + tile.row) % 2 === 0 ? '#2e7d32' : '#388e3c'; // Rasen-Schachbrettmuster
      if (tile.status === 'selected') {
        fill = '#ffb300'; // Gold/Gelb für aktive Auswahl
      } else if (tile.status === 'sold') {
        fill = '#9e9e9e'; // Grau für bereits vergeben
      }

      return {
        id: tile.id,
        x: tile.x,
        y: tile.y,
        width: tile.width,
        height: tile.height,
        fill,
        stroke: 'rgba(255, 255, 255, 0.18)',
        strokeWidth: 0.5
      };
    });
  }

  private buildPitchMarkings(): void {
    const w = this.COLS * this.CELL_PX;
    const h = this.ROWS * this.CELL_PX;
    const stroke = 'rgba(255, 255, 255, 0.75)';
    const strokeWidth = 2;

    // Strafraumtiefe (muss mit den Strafraumlinien oben übereinstimmen)
    const leftPenaltyBoxX = w * 0.16;
    const rightPenaltyBoxX = w * 0.84;
    const arcRadius = h * 0.11;

    this.pitchMarkings.lines = [
      // Außenlinien
      { points: [2, 2, w - 2, 2, w - 2, h - 2, 2, h - 2, 2, 2], stroke, strokeWidth, listening: false },
      // Mittellinie
      { points: [w / 2, 2, w / 2, h - 2], stroke, strokeWidth, listening: false },
      // Strafraum Links
      { points: [2, h * 0.22, w * 0.16, h * 0.22, w * 0.16, h * 0.78, 2, h * 0.78], stroke, strokeWidth, listening: false },
      // Torraum Links
      { points: [2, h * 0.37, w * 0.06, h * 0.37, w * 0.06, h * 0.63, 2, h * 0.63], stroke, strokeWidth, listening: false },
      // Strafraum Rechts
      { points: [w - 2, h * 0.22, w * 0.84, h * 0.22, w * 0.84, h * 0.78, w - 2, h * 0.78], stroke, strokeWidth, listening: false },
      // Torraum Rechts
      { points: [w - 2, h * 0.37, w * 0.94, h * 0.37, w * 0.94, h * 0.63, w - 2, h * 0.63], stroke, strokeWidth, listening: false }
    ];

    this.pitchMarkings.circles = [
      // Mittelkreis
      { x: w / 2, y: h / 2, radius: h * 0.16, stroke, strokeWidth, listening: false },
      // Anstoßpunkt
      { x: w / 2, y: h / 2, radius: 3, fill: '#ffffff', listening: false }
    ];

    this.pitchMarkings.arcs = [
    // Halbkreis Strafraum Links (Wölbung nach rechts ins Spielfeld)
    {
      x: rightPenaltyBoxX,
      y: h / 2,
      innerRadius: arcRadius,
      outerRadius: arcRadius,
      angle: 180,
      rotation: -90,
      clockwise: true,
      stroke,
      strokeWidth,
      listening: false
    },
    // Halbkreis Strafraum Rechts (Wölbung nach links ins Spielfeld)
    {
      x: leftPenaltyBoxX,
      y: h / 2,
      innerRadius: arcRadius,
      outerRadius: arcRadius,
      angle: 180,
      rotation: 90,
      clockwise: true,
      stroke,
      strokeWidth,
      listening: false
    }
  ];
  }

  // Click & Drag Event-Handler für Konva
  onTileMouseDown(tileIndex: number): void {
    if (this.isPitchLocked) return;
    const tile = this.tiles[tileIndex];
    if (tile.status === 'sold') return;

    this.isDragging = true;
    this.dragMode = tile.status === 'selected' ? 'deselect' : 'select';
    this.applySelectionToTile(tileIndex);
  }

  onTileMouseEnter(tileIndex: number): void {
    if (!this.isDragging || this.isPitchLocked) return;
    this.applySelectionToTile(tileIndex);
  }

  onStageMouseUp(): void {
    this.isDragging = false;
  }

  private applySelectionToTile(index: number): void {
    const tile = this.tiles[index];
    if (tile.status === 'sold') return;

    const targetStatus = this.dragMode === 'select' ? 'selected' : 'available';
    if (tile.status !== targetStatus) {
      tile.status = targetStatus;
      this.updateKonvaRects();
    }
  }

  get selectedTiles(): Tile[] {
    return this.tiles.filter((t) => t.status === 'selected');
  }

  get selectedCount(): number {
    return this.selectedTiles.length;
  }

  get totalPrice(): number {
    return this.selectedCount * this.PRICE_PER_TILE;
  }

  get totalArea(): string {
    const area = this.selectedCount * (this.TILE_SIZE_METERS * this.TILE_SIZE_METERS);
    return area.toFixed(2);
  }

  resetSelection(): void {
    this.isPitchLocked = false;
    this.tiles.forEach((t) => {
      if (t.status === 'selected') {
        t.status = 'available';
      }
    });
    this.updateKonvaRects();
  }

  lockSelectionAndNext(): void {
    if (this.selectedCount === 0) return;
    this.isPitchLocked = true;
    this.cdr.detectChanges();
    this.stepper.next();
  }

  // ==========================================
  // SCHRITT 2: PERSÖNLICHE DATEN
  // ==========================================
  private initForms(): void {
    this.personalForm = this.fb.group({
      firstName: ['', [Validators.required, Validators.minLength(2)]],
      lastName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      message: ['', [Validators.required]],
      birthDate: [null, [Validators.required]],
      photo: [null] // Optional
    });

    // Automatische Aktualisierung der Standard-Botschaft (Vor- und Nachname)
    this.personalForm.get('firstName')?.valueChanges.subscribe(() => this.syncDefaultMessage());
    this.personalForm.get('lastName')?.valueChanges.subscribe(() => this.syncDefaultMessage());

    // Schritt 3 Formular
    this.paymentForm = this.fb.group({
      method: ['invoice', Validators.required],
      invoiceEmail: ['', [Validators.required, Validators.email]],
      street: ['', Validators.required],
      zipCode: ['', [Validators.required, Validators.pattern(/^\d{4,5}$/)]],
      city: ['', Validators.required]
    });
  }

  private syncDefaultMessage(): void {
    if (this.isMessageManuallyEdited || this.personalForm.disabled) return;
    const first = this.personalForm.get('firstName')?.value?.trim() || '';
    const last = this.personalForm.get('lastName')?.value?.trim() || '';
    const fullName = `${first} ${last}`.trim();
    this.personalForm.get('message')?.setValue(fullName, { emitEvent: false });
  }

  onMessageInput(): void {
    this.isMessageManuallyEdited = true;
  }

  onFileSelected(event: Event): void {
    if (this.personalForm.disabled) return;
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      this.personalForm.patchValue({ photo: file });

      const reader = new FileReader();
      reader.onload = () => {
        this.uploadedImagePreview = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  removePhoto(event: Event): void {
    event.stopPropagation();
    if (this.personalForm.disabled) return;
    this.uploadedImagePreview = null;
    this.personalForm.patchValue({ photo: null });
  }

  backToStep1(): void {
    this.isPitchLocked = false;
    this.personalForm.enable();
    this.stepper.previous();
  }

  lockPersonalDataAndNext(): void {
    if (this.personalForm.invalid) {
      this.personalForm.markAllAsTouched();
      return;
    }

    // Formular auf readonly (disabled) setzen
    this.personalForm.disable();

    // Standard-E-Mail-Adresse für Rechnung aus Schritt 2 übernehmen
    const personalEmail = this.personalForm.getRawValue().email;
    if (!this.paymentForm.get('invoiceEmail')?.value) {
      this.paymentForm.patchValue({ invoiceEmail: personalEmail });
    }

    this.stepper.next();
  }

  // ==========================================
  // SCHRITT 3: ZAHLUNGSMETHODE
  // ==========================================
  selectPaymentMethod(method: 'invoice' | 'direct'): void {
    if (this.paymentForm.disabled) return;
    this.selectedPaymentMethod = method;
    this.paymentForm.patchValue({ method });

    const invoiceFields = ['invoiceEmail', 'street', 'zipCode', 'city'];
    if (method === 'invoice') {
      this.paymentForm.get('invoiceEmail')?.setValidators([Validators.required, Validators.email]);
      this.paymentForm.get('street')?.setValidators([Validators.required]);
      this.paymentForm.get('zipCode')?.setValidators([Validators.required, Validators.pattern(/^\d{4,5}$/)]);
      this.paymentForm.get('city')?.setValidators([Validators.required]);
    } else {
      invoiceFields.forEach((field) => this.paymentForm.get(field)?.clearValidators());
    }
    invoiceFields.forEach((field) => this.paymentForm.get(field)?.updateValueAndValidity());
  }

  backToStep2(): void {
    this.personalForm.enable();
    this.paymentForm.enable();
    this.stepper.previous();
  }

  lockPaymentAndComplete(): void {
    if (this.paymentForm.invalid) {
      this.paymentForm.markAllAsTouched();
      return;
    }

    // Zahlungsformular auf readonly setzen
    this.paymentForm.disable();

    // Kaufwerte vor dem Umsetzen auf 'sold' sichern
    this.boughtCount = this.selectedCount;
    this.boughtPrice = this.totalPrice;
    this.boughtArea = this.totalArea;

    // Gekaufte Kacheln dauerhaft als "sold" markieren
    const buyerName = `${this.personalForm.getRawValue().firstName} ${this.personalForm.getRawValue().lastName}`;
    this.tiles.forEach((tile) => {
      if (tile.status === 'selected') {
        tile.status = 'sold';
        tile.owner = buyerName;
      }
    });
    this.updateKonvaRects();

    this.stepper.next();
  }

  // ==========================================
  // SCHRITT 4: NEUSTART / ZURÜCK ZU SCHRITT 1
  // ==========================================
  restartProcess(): void {
    this.isPitchLocked = false;
    this.isMessageManuallyEdited = false;
    this.uploadedImagePreview = null;

    this.boughtCount = 0;
    this.boughtPrice = 0;
    this.boughtArea = '0.00';

    this.personalForm.enable();
    this.personalForm.reset();

    this.paymentForm.enable();
    this.paymentForm.reset({ method: 'invoice' });
    this.selectPaymentMethod('invoice');

    this.stepper.reset();
  }
}
