const marqueurEvenement = {
    id: 'marqueursEvenement',
    beforeDatasetsDraw(graphique, args, options) {
        const evenements = options.evenements || [];
        const { ctx, chartArea: { top, bottom }, scales: { x } } = graphique;

        ctx.save();

        // Affiche et déplace la bande vertical du slider de controle
        if (options.indexAnnee !== undefined && options.indexAnnee !== null) {
            const sliderX = x.getPixelForValue(options.indexAnnee);
            if (sliderX !== undefined) {
                ctx.fillStyle = 'rgba(13, 110, 253, 0.12)';
                ctx.fillRect(sliderX - 12, top, 24, bottom - top);
                ctx.beginPath();
                ctx.lineWidth = 2;
                ctx.strokeStyle = 'rgba(13, 110, 253, 0.8)';
                ctx.moveTo(sliderX, top);
                ctx.lineTo(sliderX, bottom);
                ctx.stroke();
            }
        }

        // Affichage des événement sur le graphique
        evenements.forEach(evenement => {
            const xPos = x.getPixelForValue(evenement.label);
            if (xPos === undefined) return;

            // Affiche une bande de couleur
            if (evenement.bandWidth) {
                ctx.fillStyle = evenement.bandColor || 'rgba(220, 53, 69, 0.08)';
                ctx.fillRect(xPos - evenement.bandWidth / 2, top, evenement.bandWidth, bottom - top);
            }

            // Affiche une ligne vertical de tirets verticaux
            ctx.beginPath();
            ctx.setLineDash([5, 5]);
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = evenement.color || 'rgba(220, 53, 69, 0.8)';
            ctx.moveTo(xPos, top);
            ctx.lineTo(xPos, bottom);
            ctx.stroke();
            ctx.setLineDash([]);

            // Affichage du nom de l'événement
            ctx.font = 'bold 11px sans-serif';
            ctx.fillStyle = evenement.color || 'rgba(220, 53, 69, 1)';
            ctx.textAlign = evenement.align || 'center';
            const offsetX = evenement.align === 'right' ? -6 : evenement.align === 'left' ? 6 : 0;
            ctx.fillText(evenement.text, xPos + offsetX, top + (evenement.offsetY || 14));
        });

        ctx.restore();
    }
};

// Créer un graphique à partir des paramétres et des données
function creationGraphiqueAnime(canvasId, labels, datasets, yMax, evenements = []) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;

    // Suit quelle ligne du graphique est survolée par l'utilisateur
    let datasetSurvole = null;

    const datasetStates = datasets.map(ds => ({
        targetValues: [...ds.data],
        animatedValues: new Array(ds.data.length).fill(0),
        borderColor: ds.borderColor,
        backgroundColor: ds.backgroundColor,
        isShown: true,
        activeTl: null
    }));

    // Réinitialise l'apparence de toutes les lignes
    const reinitialiseFocus = (graphique) => {
        if (datasetSurvole === null) return;
        datasetSurvole = null;

        graphique.data.datasets.forEach((ds, idx) => {
            const state = datasetStates[idx];
            if (!state.isShown) return;
            ds.borderColor = state.borderColor;
            ds.backgroundColor = state.backgroundColor;
            ds.pointBackgroundColor = state.borderColor;
            ds.borderWidth = 2;
        });

        graphique.update('none');
    };

    // Initialisation du graphique
    const graphique = new Chart(canvas, {
        type: 'line',
        data: {
            labels: labels,
            datasets: datasets.map((ds, i) => ({
                label: ds.label,
                data: datasetStates[i].animatedValues, // Liaison avec GSAP
                borderColor: ds.borderColor,
                backgroundColor: ds.backgroundColor,
                pointBackgroundColor: ds.borderColor,
                borderWidth: 2,
                pointRadius: 3,
                tension: 0.3
            }))
        },
        plugins: [marqueurEvenement],
        options: {
            animation: false,
            interaction: {
                mode: 'nearest',
                intersect: false
            },

            // Met en valeur la ligne survolée en atténuant les autres lignes
            onHover(event, elements, graphique) {
                const indexSurvole = elements.length > 0 ? elements[0].datasetIndex : null;

                if (indexSurvole !== datasetSurvole) {
                    datasetSurvole = indexSurvole;

                    graphique.data.datasets.forEach((ds, idx) => {
                        const state = datasetStates[idx];
                        if (!state.isShown) return;

                        if (datasetSurvole === null || datasetSurvole === idx) {
                            // Agrandit la bordure de la ligne survolée
                            ds.borderColor = state.borderColor;
                            ds.backgroundColor = state.backgroundColor;
                            ds.pointBackgroundColor = state.borderColor;
                            ds.borderWidth = datasetSurvole === idx ? 3.5 : 2;
                        } else {
                            // Atténuation des couleurs si l'utilisateur survole une autre ligne
                            ds.borderColor = state.borderColor.replace(/[\d.]+\)$/, '0.15)');
                            ds.backgroundColor = state.backgroundColor.replace(/[\d.]+\)$/, '0.05)');
                            ds.pointBackgroundColor = state.borderColor.replace(/[\d.]+\)$/, '0.15)');
                            ds.borderWidth = 1.5;
                        }
                    });

                    graphique.update('none');
                }
            },

            scales: {
                y: {
                    min: 0,
                    max: yMax
                }
            },

            plugins: {
                marqueursEvenement: {
                    evenements: evenements,
                    indexAnnee: null
                },

                // Modification du tooltip
                tooltip: {
                    callbacks: {
                        // Affiche le nom de l'évément lié à la période
                        afterTitle(tooltipItems) {
                            if (!tooltipItems.length) return '';
                            const currentLabel = tooltipItems[0].label;
                            const matchedEvents = evenements.filter(ev => ev.label === currentLabel);
                            return matchedEvents.map(ev => ev.text);
                        },
                        // Calculation des pourcentages de différences entre les années
                        label(context) {
                            const dsIndex = context.datasetIndex;
                            const ptIndex = context.dataIndex;
                            const label = context.dataset.label || '';
                            const targetArr = datasetStates[dsIndex].targetValues;
                            const currentVal = targetArr[ptIndex];

                            if (ptIndex === 0 || targetArr[ptIndex - 1] === 0) {
                                return `${label}: ${currentVal} (reference year)`;
                            }

                            const prevVal = targetArr[ptIndex - 1];
                            const pctChange = ((currentVal - prevVal) / prevVal) * 100;
                            const signe = pctChange > 0 ? '+' : '';
                            const fleche = pctChange > 0 ? '▲' : pctChange < 0 ? '▼' : '▶';

                            return `${label}: ${currentVal} (${fleche} ${signe}${pctChange.toFixed(1)}%)`;
                        }
                    }
                },

                // Animation GSAP pour les événements liés à la légende d'un graphique
                legend: {
                    onClick(e, legendItem, legend) {
                        const index = legendItem.datasetIndex;
                        const ci = legend.chart;
                        const dataset = ci.data.datasets[index];
                        const state = datasetStates[index];

                        // Stop les animations en cours
                        if (state.activeTl) state.activeTl.kill();

                        const tl = gsap.timeline({
                            onUpdate: () => ci.update('none')
                        });
                        state.activeTl = tl;

                        if (state.isShown) {
                            // Cache les données si l'utilisateur clique sur sa légende
                            state.isShown = false;

                            tl.to(dataset, {
                                pointRadius: 0,
                                borderColor: state.borderColor.replace(/[\d.]+\)$/, '0)'),
                                backgroundColor: state.backgroundColor.replace(/[\d.]+\)$/, '0)'),
                                pointBackgroundColor: state.borderColor.replace(/[\d.]+\)$/, '0)'),
                                duration: 0.4,
                                ease: "steps(12)"
                            }, 0);

                            tl.to(state.animatedValues, {
                                endArray: new Array(state.targetValues.length).fill(0),
                                duration: 0.4,
                                ease: "back.out(1.2)",
                                onComplete: () => {
                                    ci.setDatasetVisibility(index, false);
                                    ci.update('none');
                                }
                            }, 0);

                        } else {
                            // Reaffiche les données
                            state.isShown = true;
                            ci.setDatasetVisibility(index, true);

                            tl.to(dataset, {
                                pointRadius: 3,
                                borderColor: state.borderColor,
                                backgroundColor: state.backgroundColor,
                                pointBackgroundColor: state.borderColor,
                                duration: 1.3,
                                ease: "steps(12)"
                            }, 0);

                            state.animatedValues.forEach((_, pointIdx) => {
                                tl.to(state.animatedValues, {
                                    [pointIdx]: state.targetValues[pointIdx],
                                    duration: 1.0,
                                    ease: "expoScale(>0.5,7,>none)"
                                }, pointIdx * 0.02);
                            });
                        }
                    }
                }
            }
        }
    });

    // Reinitialise la transparence des lignes
    canvas.addEventListener('mouseleave', () => reinitialiseFocus(graphique));

    // Animation de chargement
    gsap.from(canvas, {
        y: 30,
        opacity: 0,
        duration: 0.7,
        ease: "power2.out"
    });

    const introTl = gsap.timeline({
        onUpdate: () => graphique.update('none')
    });

    datasetStates.forEach((state, dsIdx) => {
        state.animatedValues.forEach((_, pointIdx) => {
            introTl.to(state.animatedValues, {
                [pointIdx]: state.targetValues[pointIdx],
                duration: 1.1,
                ease: "elastic.out(1, 0.6)"
            }, (dsIdx * 0.12) + (pointIdx * 0.025));
        });
    });

    return {
        graphique,
        datasetStates,

        // Change le type de graphique et lancement de l'animation de GSAP
        changementTypeGraph() {
            const nouveauType = graphique.config.type === 'line' ? 'bar' : 'line';
            graphique.config.type = nouveauType;

            datasetStates.forEach((state) => {
                if (!state.isShown) return;
                state.animatedValues.fill(0);
                state.animatedValues.forEach((_, pointIdx) => {
                    gsap.to(state.animatedValues, {
                        [pointIdx]: state.targetValues[pointIdx],
                        duration: 0.6,
                        ease: "power2.out",
                        delay: pointIdx * 0.015,
                        onUpdate: () => graphique.update('none')
                    });
                });
            });

            graphique.update();
            return nouveauType;
        },

        // Déplace la bar de soulignement de la période séléctionnée sur le graphique
        anneeSouligne(index) {
            graphique.options.plugins.marqueursEvenement.indexAnnee = index;
            graphique.update('none');
        }
    };
}

// Lie les boutons et slider en paramètre avec le graphique et données en paramètre
function lierControlesExternes(suffix, chartCtrl, labels, datasets) {
    if (!chartCtrl) return;

    // Initialisation du bouton pour le changement de type de graphique
    const btnType = document.getElementById(`toggleType${suffix}`);
    if (btnType) {
        btnType.addEventListener("click", () => {
            const currentType = chartCtrl.changementTypeGraph();
            btnType.textContent = currentType === 'line'
                ? "Switch to a bar chart"
                : "Switch to a line chart";
        });
    }

    // Initialisation du slider pour la sélection de l'année
    const slider = document.getElementById(`slider${suffix}`);
    const labelAnnee = document.getElementById(`labelAnnee${suffix}`);
    const resume = document.getElementById(`resume${suffix}`);

    if (slider) {
        slider.min = 0;
        slider.max = labels.length - 1;
        slider.value = 0;

        if (labelAnnee) labelAnnee.textContent = labels[0];

        slider.addEventListener("input", (e) => {
            const idx = parseInt(e.target.value, 10);
            const selectedPeriod = labels[idx];

            // Met à jour le contenu de la balise de l'année séléctionnée
            if (labelAnnee) labelAnnee.textContent = selectedPeriod;
            chartCtrl.anneeSouligne(idx);

            // Affiche les détails des données de l'année séléctionnée
            if (resume) {
                const details = datasets
                    .map(ds => `<strong>${ds.label} :</strong> ${ds.data[idx]}`)
                    .join(" ; ");
                resume.innerHTML = `In <strong>${selectedPeriod}</strong>: ${details}`;
            }
        });
    }
}

// Initialisation des graphiques
function setupEventListener() {
    // Années des données pour les données de consommation à l'exterieur
    const periodes = [
        '2001-02', '2002-03', '2003-04', '2004-05', '2005-06',
        '2006', '2007', '2008', '2009', '2010',
        '2011', '2012', '2013', '2014', '2015',
        '2015-16', '2016-17', '2017-18', '2018-19', '2019-20',
        '2020-21', '2021-22', '2022-23', '2023-24', '2024-25'
    ];

    // Années des données pour les données de consommation à la maison
    const periodesHome = [
        '2001', '2002', '2003', '2004', '2005',
        '2006', '2007', '2008', '2009', '2010',
        '2011', '2012', '2013', '2014', '2015',
        '2016', '2017', '2018', '2019', '2020',
        '2021', '2022', '2023', '2024'
    ];

    // Données de consommation de boissons à l'exterieur
    const donneesBoissonOut = [
        {
            label: 'Diet sodas (ml)',
            data: [57, 54, 59, 44, 46, 44, 36, 36, 33, 46, 47, 35, 39, 39, 38, 40, 46, 45, 48, 55, 11, 21, 31, 33, 34],
            borderColor: 'rgba(75, 192, 192, 1)',
            backgroundColor: 'rgba(75, 192, 192, 0.2)'
        },
        {
            label: 'Sugary sodas (ml)',
            data: [238, 239, 239, 213, 203, 195, 179, 174, 171, 153, 142, 144, 135, 119, 116, 117, 119, 113, 115, 100, 21, 45, 50, 49, 46],
            borderColor: 'rgba(255, 159, 64, 1)',
            backgroundColor: 'rgba(255, 159, 64, 0.2)'
        },
        {
            label: 'Alcoholic beverages (ml)',
            data: [733, 704, 664, 616, 597, 561, 503, 443, 449, 413, 394, 355, 321, 320, 326, 398, 411, 393, 365, 398, 66, 191, 196, 197, 201],
            borderColor: 'rgba(153, 102, 255, 1)',
            backgroundColor: 'rgba(153, 102, 255, 0.2)'
        }
    ];

    // Données pour la consommation de nourriture à l'exterieur
    const donneesNourritureOut = [
        {
            label: 'Indian / Chinese / Thai dishes',
            data: [22, 29, 29, 33, 30, 29, 34, 31, 28, 31, 30, 28, 31, 29, 31, 29, 32, 26, 28, 29, 5, 15, 14, 21, 18],
            borderColor: 'rgba(255, 99, 132, 1)',
            backgroundColor: 'rgba(255, 99, 132, 0.2)'
        },
        {
            label: 'Hamburgers',
            data: [25, 24, 23, 20, 19, 18, 16, 17, 16, 16, 16, 16, 15, 16, 18, 18, 19, 19, 19, 23, 7, 14, 15, 15, 14],
            borderColor: 'rgba(54, 162, 235, 1)',
            backgroundColor: 'rgba(54, 162, 235, 0.2)'
        },
        {
            label: 'Meat pies & puff pastries',
            data: [14, 15, 16, 15, 13, 13, 12, 11, 11, 11, 10, 10, 8, 9, 9, 9, 10, 8, 10, 9, 2, 4, 5, 6, 5],
            borderColor: 'rgba(255, 206, 86, 1)',
            backgroundColor: 'rgba(255, 206, 86, 0.2)'
        },
        {
            label: 'Pizzas',
            data: [13, 13, 13, 13, 11, 12, 11, 12, 11, 13, 12, 11, 11, 12, 12, 13, 13, 13, 15, 15, 3, 9, 8, 8, 8],
            borderColor: 'rgba(75, 192, 192, 1)',
            backgroundColor: 'rgba(75, 192, 192, 0.2)'
        },
        {
            label: 'Fries',
            data: [50, 48, 46, 44, 41, 39, 36, 36, 35, 33, 36, 34, 35, 37, 41, 42, 38, 37, 38, 38, 9, 20, 22, 22, 21],
            borderColor: 'rgba(153, 102, 255, 1)',
            backgroundColor: 'rgba(153, 102, 255, 0.2)'
        }
    ];

    // Données pour la consommation de boisson à la maison
    const donneesBoissonHome = [
        {
            label: 'Soft drinks, concentrated, not low calorie (ml)',
            data: [608, 587, 660, 626, 600, 638, 573, 587, 583, 532, 379, 335, 321, 258, 263, 245, 231, 230, 203, 245, 302, 207, 195, 172],
            borderColor: 'rgba(75, 192, 192, 1)',
            backgroundColor: 'rgba(75, 192, 192, 0.2)'
        },
        {
            label: 'Soft drinks, not concentrated, not low calorie (ml)',
            data: [658, 678, 762, 765, 676, 635, 605, 606, 625, 607, 576, 549, 557, 516, 469, 404, 437, 427, 406, 393, 399, 337, 325, 301],
            borderColor: 'rgba(255, 159, 64, 1)',
            backgroundColor: 'rgba(255, 159, 64, 0.2)'
        },
        {
            label: 'Soft drinks, concentrated, low calorie (ml)',
            data: [144, 153, 148, 135, 132, 171, 172, 168, 160, 234, 286, 340, 354, 367, 347, 441, 347, 413, 476, 504, 396, 362, 398, 406],
            borderColor: 'rgba(153, 102, 255, 1)',
            backgroundColor: 'rgba(153, 102, 255, 0.2)'
        },
        {
            label: 'Soft drinks, not concentrated, low calorie (ml)',
            data: [335, 339, 362, 306, 310, 363, 337, 321, 309, 345, 390, 409, 433, 406, 443, 518, 493, 571, 573, 669, 573, 595, 637, 569],
            borderColor: 'rgba(54, 162, 235, 1)',
            backgroundColor: 'rgba(54, 162, 235, 0.2)'
        }
    ];

    // Données pour la consommation de nourriture à la maison
    const donneesNourritureHome = [
        {
            label: 'Cooked meals & prepared meats',
            data: [145, 157, 155, 155, 152, 146, 148, 145, 151, 161, 157, 164, 164, 163, 164, 168, 170, 179, 189, 183, 183, 175, 168, 184, 182],
            borderColor: 'rgba(255, 99, 132, 1)',
            backgroundColor: 'rgba(255, 99, 132, 0.2)'
        },
        {
            label: 'Table sugar',
            data: [112, 111, 102, 99, 94, 92, 92, 93, 90, 90, 93, 91, 91, 78, 75, 75, 73, 68, 63, 56, 71, 53, 51, 57, 49],
            borderColor: 'rgba(54, 162, 235, 1)',
            backgroundColor: 'rgba(54, 162, 235, 0.2)'
        },
        {
            label: 'Potato chips & snacks',
            data: [59, 57, 60, 58, 56, 56, 55, 54, 55, 57, 56, 55, 57, 56, 56, 58, 56, 60, 62, 61, 66, 66, 64, 61, 58],
            borderColor: 'rgba(255, 206, 86, 1)',
            backgroundColor: 'rgba(255, 206, 86, 0.2)'
        },
        {
            label: 'Cakes, brioches & pastries',
            data: [163, 164, 164, 164, 168, 165, 159, 153, 158, 153, 151, 149, 150, 147, 155, 154, 150, 159, 151, 163, 158, 165, 161, 159, 153],
            borderColor: 'rgba(75, 192, 192, 1)',
            backgroundColor: 'rgba(75, 192, 192, 0.2)'
        },
        {
            label: 'Pizzas (frozen, fresh & takeaway)',
            data: [70, 66, 67, 69, 74, 70, 73, 70, 71, 76, 76, 80, 78, 75, 86, 88, 85, 88, 89, 88, 87, 76, 85, 84, 73],
            borderColor: 'rgba(153, 102, 255, 1)',
            backgroundColor: 'rgba(153, 102, 255, 0.2)'
        }
    ];

    // Création des évenements affiché sur les graphiques
    const evenementBoisson = [
        { label: '2011', text: 'evenement', color: 'rgba(108, 117, 125, 0.9)', align: 'center' },
        { label: '2015', text: 'evenement', color: 'rgba(255, 159, 64, 1)', align: 'right', offsetY: 28 },
        { label: '2020-21', text: 'COVID-19', color: 'rgba(220, 53, 69, 1)', bandWidth: 34, bandColor: 'rgba(220, 53, 69, 0.08)', align: 'center' }
    ];

    const evenementNourriture = [
        { label: '2015', text: 'evenement', color: 'rgba(108, 117, 125, 0.9)', align: 'center' },
        { label: '2020-21', text: 'COVID-19', color: 'rgba(220, 53, 69, 1)', bandWidth: 34, bandColor: 'rgba(220, 53, 69, 0.08)', align: 'right' }
    ];

    const evenementNourritureHome = [
        { label: '2015', text: 'evenement', color: 'rgba(108, 117, 125, 0.9)', align: 'center' },
        { label: '2020', text: 'COVID-19', color: 'rgba(220, 53, 69, 1)', bandWidth: 34, bandColor: 'rgba(220, 53, 69, 0.08)', align: 'right' }
    ];

    const evenementBoissonHome = [
        { label: '2011', text: 'evenement', color: 'rgba(108, 117, 125, 0.9)', align: 'center' },
        { label: '2015', text: 'evenement', color: 'rgba(255, 159, 64, 1)', align: 'right', offsetY: 28 },
        { label: '2020', text: 'COVID-19', color: 'rgba(220, 53, 69, 1)', bandWidth: 34, bandColor: 'rgba(220, 53, 69, 0.08)', align: 'center' }
    ];

    // Création des graphiques.
    const ctrlBoissonOut = creationGraphiqueAnime("lineBoissonOut", periodes, donneesBoissonOut, 800, evenementBoisson);
    const ctrlNourritureOut = creationGraphiqueAnime("lineNourritureOut", periodes, donneesNourritureOut, 60, evenementNourriture);
    const ctrlBoissonHome = creationGraphiqueAnime("lineBoissonHome", periodesHome, donneesBoissonHome, 800, evenementBoissonHome);
    const ctrlNourritureHome = creationGraphiqueAnime("lineNourritureHome", periodesHome, donneesNourritureHome, 200, evenementNourritureHome);

    // Liaison des éléments de controle des graphiques avec les canvas des graphiques.
    lierControlesExternes("BoissonOut", ctrlBoissonOut, periodes, donneesBoissonOut);
    lierControlesExternes("NourritureOut", ctrlNourritureOut, periodes, donneesNourritureOut);
    lierControlesExternes("BoissonHome", ctrlBoissonHome, periodesHome, donneesBoissonHome);
    lierControlesExternes("NourritureHome", ctrlNourritureHome, periodesHome, donneesNourritureHome);
}

//Execute la fonction setupEventListener lorsque la page est complétement chargée.
window.addEventListener("load", setupEventListener);
