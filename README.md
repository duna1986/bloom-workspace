# Bloom Workspace

Bloom Workspace es una aplicación web de productividad diseñada para organizar tareas, calendario, empresas, ideas, post-it, notificaciones y sesiones de enfoque con una estética calmada.

## Demo en GitHub Pages

Cuando actives GitHub Pages, la URL tendrá este formato:

```txt
https://duna1986.github.io/bloom-workspace/
```

## Estructura

```txt
bloom-workspace/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── script.js
├── assets/
│   └── logo/
│       └── bloom.svg
├── manifest.webmanifest
├── service-worker.js
└── README.md
```

## Cómo subirlo correctamente a GitHub

1. Descomprime este ZIP.
2. Sube el contenido de la carpeta al repositorio, no el ZIP.
3. En GitHub ve a **Settings → Pages**.
4. En **Source**, elige **Deploy from a branch**.
5. Branch: `main`.
6. Folder: `/ (root)`.
7. Guarda.
8. Espera 1-2 minutos y abre la URL de GitHub Pages.

## Importante

El repositorio debe tener `index.html` en la raíz. Si está dentro de una subcarpeta, GitHub Pages no lo encontrará.


## Plantillas

Esta versión incluye una pestaña de Plantillas para guardar referencias a documentos PDF, Word, Excel, imágenes o enlaces.


## Bloom Library v1.1

Esta versión sustituye la antigua pestaña de Plantillas por una Biblioteca real basada en IndexedDB.

Funciones:
- Importar archivos desde el ordenador.
- Arrastrar y soltar archivos.
- Guardar PDFs, Word, Excel, PowerPoint, imágenes, ZIP, texto y Markdown.
- Vista en cuadrícula y lista.
- Carpetas, etiquetas, favoritos, búsqueda y asociación con empresas.
- Vista previa de imágenes y PDFs.
- Descargar, renombrar, mover, editar notas y eliminar documentos.

Nota: los archivos se guardan localmente en el navegador/dispositivo. Si borras los datos del navegador, se pueden perder.


## Bloom Library v1.2 Simple Working

Esta versión vuelve a la base estable v1.1 y añade carpetas personalizables con una lógica más sencilla:
- Las carpetas se guardan como nombres de texto, no como objetos.
- Icono/color/fijado se guardan aparte.
- Crear, editar, eliminar y reordenar carpetas.
- Botón reparar para limpiar datos antiguos corruptos.
